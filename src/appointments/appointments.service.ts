import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AuthUser } from '../auth/auth.types';
import { ACTIVE_APPOINTMENT_STATUSES } from '../common/enums';
import { RULES } from '../common/event-rules';
import { toTicketView, toUserView } from '../common/mappers';
import { slotsConflict } from '../common/slots';
import { AppointmentView, BookingDetailsView } from '../common/views';
import { AttendanceService } from '../attendance/attendance.service';
import { WaitingService } from '../clinics/waiting.service';
import { Appointment, Clinic, Slot, Ticket, Visitor, WaitingEntry } from '../entities';
import { SettingsService } from '../settings/settings.service';
import { BookSlotDto } from './appointments.dto';

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    @InjectRepository(Ticket) private readonly tickets: Repository<Ticket>,
    private readonly waiting: WaitingService,
    private readonly settings: SettingsService,
    private readonly attendance: AttendanceService,
  ) {}

  // ---------- العرض ----------

  /** كل الحجوزات. المستشار يرى حجوزات عياداته فقط */
  async list(user: AuthUser): Promise<AppointmentView[]> {
    const where = user.role === 'consultant' ? { clinic: { consultantId: user.consultantId ?? '__none__' } } : {};
    const rows = await this.appointments.find({ where, relations: this.relations });
    return rows.map((a) => this.toView(a)).sort(byTime);
  }

  async viewsForVisitor(userId: string): Promise<AppointmentView[]> {
    const rows = await this.appointments.find({ where: { userId }, relations: this.relations });
    return rows.map((a) => this.toView(a)).sort(byTime);
  }

  /** تفاصيل حجز كاملة: الحجز + بيانات الزائر + تذكرته وحضوره + بقية حجوزاته وانتظاره. المستشار يرى حجوزات عياداته فقط */
  async details(id: string, user: AuthUser): Promise<BookingDetailsView> {
    const row = await this.appointments.findOne({ where: { id }, relations: this.relations });
    if (!row) throw new NotFoundException('الحجز غير موجود');
    if (user.role === 'consultant' && row.clinic.consultantId !== user.consultantId) throw new ForbiddenException('هذا الحجز ليس في إحدى عياداتك');

    const visitor = await this.visitors.findOneOrFail({ where: { id: row.userId } });
    const ticket = await this.tickets.findOne({ where: { userId: row.userId } });
    const others = (await this.viewsForVisitor(row.userId)).filter((a) => a.id !== id);
    return {
      appointment: this.toView(row),
      visitor: toUserView(visitor),
      ticket: ticket ? toTicketView(ticket) : null,
      attendance: await this.attendance.details(row.userId),
      otherBookings: user.role === 'consultant' ? others.filter((a) => a.consultantId === user.consultantId) : others,
      waiting: await this.waiting.viewsFor(row.userId),
    };
  }

  // ---------- الحجز ----------

  async book(userId: string, dto: BookSlotDto): Promise<AppointmentView> {
    const question = dto.question.trim();
    if (!question) throw new BadRequestException('اكتب سؤالك أو مشكلتك قبل الحجز');

    const id = await this.ds.transaction(async (em) => {
      // قفل الموعد: يمنع حجزه مرتين في نفس اللحظة
      const slot = await em.findOne(Slot, { where: { id: dto.slotId }, lock: { mode: 'pessimistic_write' } });
      if (!slot) throw new NotFoundException('الموعد غير موجود');
      if (slot.status === 'closed') throw new BadRequestException('هذا الموعد مغلق');
      const clinic = await em.findOneOrFail(Clinic, { where: { id: slot.clinicId } });
      if (!clinic.bookingOpen) throw new BadRequestException('الحجز موقوف حاليًا لهذه العيادة');

      if ((await em.count(Appointment, { where: { slotId: slot.id, status: In(ACTIVE_APPOINTMENT_STATUSES) } })) > 0) {
        throw new BadRequestException('هذا الموعد محجوز');
      }
      const mine = await em.find(Appointment, { where: { userId, status: In(ACTIVE_APPOINTMENT_STATUSES) }, relations: { slot: true, clinic: true } });
      if (mine.some((a) => a.clinicId === clinic.id)) throw new BadRequestException('لديك حجز في هذه العيادة بالفعل');
      if (mine.length >= RULES.maxClinicsPerVisitor) throw new BadRequestException('الحد الأقصى للحجز عيادتان فقط');
      // لا يمكن حضور عيادتين في نفس الوقت
      const clash = mine.find((a) => slotsConflict(a.slot.startTime, slot.startTime));
      if (clash) throw new BadRequestException(`لديك حجز في «${clash.clinic.name}» الساعة ${clash.slot.startTime} يتعارض مع هذا الموعد، اختر وقتًا آخر`);

      // لو كان الزائر في قائمة انتظار هذه العيادة، يخرج منها
      await em.delete(WaitingEntry, { userId, clinicId: clinic.id });
      return (await em.save(em.create(Appointment, { userId, clinicId: clinic.id, slotId: slot.id, question, status: 'booked' }))).id;
    });
    return this.requireView(id);
  }

  // ---------- الإلغاء وتغيير الموعد ----------

  /** إلغاء حجز (صاحبه أو الإدارة). يرقّي أول منتظر مؤهل إلى الموعد الشاغر */
  async cancel(id: string, user: AuthUser): Promise<{ promoted: string | null }> {
    const appt = await this.requireOwned(id, user);
    if (appt.status !== 'booked') throw new BadRequestException('لا يمكن إلغاء هذا الحجز');
    appt.status = 'cancelled';
    await this.appointments.save(appt);
    const promoted = await this.waiting.promoteIntoSlot(appt.clinicId, appt.slotId);
    return { promoted };
  }

  /**
   * نقل الحجز إلى موعد آخر.
   * الزائر: داخل نفس العيادة فقط. الموظف (متطوع/مدير): يمكنه النقل إلى موعد في أي عيادة (تعيين حجز الزائر).
   * يُرفض إن تعارض الموعد الجديد مع حجز آخر للزائر.
   */
  async reschedule(id: string, newSlotId: string, user: AuthUser): Promise<{ ok: true }> {
    const appt = await this.requireOwned(id, user);
    if (appt.status !== 'booked') throw new BadRequestException('لا يمكن تعديل هذا الحجز');
    const oldClinicId = appt.clinicId;
    const oldSlotId = appt.slotId;

    await this.ds.transaction(async (em) => {
      const slot = await em.findOne(Slot, { where: { id: newSlotId }, lock: { mode: 'pessimistic_write' } });
      if (!slot) throw new NotFoundException('الموعد غير موجود');
      const sameClinic = slot.clinicId === appt.clinicId;
      if (!sameClinic && user.kind !== 'staff') throw new BadRequestException('يجب أن يكون الموعد الجديد في نفس العيادة');
      if (slot.status === 'closed') throw new BadRequestException('الموعد الجديد مغلق');
      if ((await em.count(Appointment, { where: { slotId: slot.id, status: In(ACTIVE_APPOINTMENT_STATUSES) } })) > 0) {
        throw new BadRequestException('الموعد الجديد محجوز');
      }

      // بقية حجوزات الزائر (بدون هذا الحجز): لا تكرار للعيادة ولا تعارض في الوقت
      const others = await em.find(Appointment, {
        where: { userId: appt.userId, status: In(ACTIVE_APPOINTMENT_STATUSES) },
        relations: { slot: true, clinic: true },
      });
      const rest = others.filter((a) => a.id !== id);
      if (!sameClinic && rest.some((a) => a.clinicId === slot.clinicId)) throw new BadRequestException('للزائر حجز في العيادة الجديدة بالفعل');
      const clash = rest.find((a) => slotsConflict(a.slot.startTime, slot.startTime));
      if (clash) throw new BadRequestException(`يتعارض مع حجز في «${clash.clinic.name}» الساعة ${clash.slot.startTime}`);

      await em.update(Appointment, { id }, { slotId: slot.id, clinicId: slot.clinicId });
      if (!sameClinic) await em.delete(WaitingEntry, { userId: appt.userId, clinicId: slot.clinicId });
    });
    // الموعد القديم أصبح شاغرًا فيستفيد منه أول منتظر
    await this.waiting.promoteIntoSlot(oldClinicId, oldSlotId);
    return { ok: true };
  }

  // ---------- يوم الفعالية ----------

  /**
   * تسجيل حضور الاستشارة أو غيابها.
   * عند الغياب: يُضاف أول منتظر حضر الفعالية فعلًا في آخر صف العيادة.
   * waitingNotArrived = عدد المنتظرين إن وُجدوا ولم يحضر أحد منهم بعد.
   */
  async mark(id: string, status: 'attended' | 'no_show'): Promise<{ promoted: string | null; waitingNotArrived: number }> {
    const appt = await this.appointments.findOne({ where: { id } });
    if (!appt) throw new NotFoundException('الحجز غير موجود');
    if (appt.status !== 'booked') throw new BadRequestException('تم تسجيل حالة هذا الحجز مسبقًا');
    appt.status = status;
    await this.appointments.save(appt);

    if (status !== 'no_show') return { promoted: null, waitingNotArrived: 0 };
    const promoted = await this.waiting.addToEndOfQueue(appt.clinicId);
    const waitingNotArrived = promoted ? 0 : await this.waiting.countInClinic(appt.clinicId);
    return { promoted, waitingNotArrived };
  }

  // ---------- الإلغاء التلقائي ----------

  /** يلغي حجوزات من لم يؤكد حضوره، ويرقّي المنتظرين مكانهم. يُستدعى يدويًا أو من المجدول */
  async autoCancelUnconfirmed(): Promise<{ cancelled: number; promoted: number }> {
    const rows = await this.appointments.find({
      where: { status: 'booked', user: { status: 'registered' } },
      relations: { user: true },
    });
    let promoted = 0;
    for (const appt of rows) {
      appt.status = 'cancelled';
      await this.appointments.save(appt);
      if (await this.waiting.promoteIntoSlot(appt.clinicId, appt.slotId)) promoted += 1;
    }
    await this.settings.markAutoCancelDone();
    return { cancelled: rows.length, promoted };
  }

  // ---------- داخلي ----------

  private readonly relations = { user: true, clinic: { consultant: true }, slot: true } as const;

  private async requireView(id: string): Promise<AppointmentView> {
    const row = await this.appointments.findOne({ where: { id }, relations: this.relations });
    if (!row) throw new NotFoundException('الحجز غير موجود');
    return this.toView(row);
  }

  /** الحجز موجود ويملكه المستخدم (الزائر) أو أن المستخدم موظف */
  private async requireOwned(id: string, user: AuthUser): Promise<Appointment> {
    const appt = await this.appointments.findOne({ where: { id } });
    if (!appt) throw new NotFoundException('الحجز غير موجود');
    if (user.kind === 'visitor' && appt.userId !== user.sub) throw new ForbiddenException('لا يمكنك تعديل هذا الحجز');
    return appt;
  }

  /** يحوّل الكيان لشكل الاستجابة. يتطلب تحميل relations */
  toView(a: Appointment & { user: Visitor; clinic: Clinic; slot: Slot }): AppointmentView {
    return {
      id: a.id,
      userId: a.userId,
      clinicId: a.clinicId,
      slotId: a.slotId,
      question: a.question,
      status: a.status,
      createdAt: a.createdAt.toISOString(),
      userName: a.user.name,
      userStatus: a.user.status,
      clinicName: a.clinic.name,
      clinicIcon: a.clinic.icon,
      consultantId: a.clinic.consultantId,
      consultantName: a.clinic.consultant?.name ?? '—',
      time: a.slot.startTime,
    };
  }
}

const byTime = (a: AppointmentView, b: AppointmentView) => a.time.localeCompare(b.time);
