import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AttendanceService } from '../attendance/attendance.service';
import { AuthUser } from '../auth/auth.types';
import { ACTIVE_APPOINTMENT_STATUSES } from '../common/enums';
import { RULES } from '../common/event-rules';
import { nextSlotTime, slotsConflict } from '../common/slots';
import { WaitingView } from '../common/views';
import { Appointment, Clinic, Slot, WaitingEntry } from '../entities';
import { NotificationsService } from '../notifications/notifications.service';
import { JoinWaitingDto } from './clinics.dto';

/**
 * قائمة الانتظار.
 * الترتيب: المؤكِّدون أولًا ثم الأقدم تسجيلًا.
 * حالتان للإضافة من القائمة:
 *  1) قبل الفعالية (إلغاء حجز / فتح موعد): ترقية أول منتظر مؤهل إلى الموعد الشاغر نفسه.
 *  2) يوم الفعالية (No Show): إضافة أول منتظر **حضر فعلًا** في آخر صف العيادة (موعد جديد).
 */
@Injectable()
export class WaitingService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRepository(WaitingEntry) private readonly waiting: Repository<WaitingEntry>,
    @InjectRepository(Slot) private readonly slots: Repository<Slot>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(Clinic) private readonly clinics: Repository<Clinic>,
    private readonly notifications: NotificationsService,
    private readonly attendance: AttendanceService,
  ) {}

  // ---------- للزائر ----------

  async join(userId: string, dto: JoinWaitingDto) {
    const clinic = await this.clinics.findOne({ where: { id: dto.clinicId } });
    if (!clinic) throw new NotFoundException('العيادة غير موجودة');
    const question = dto.question.trim();
    if (!question) throw new BadRequestException('اكتب سؤالك أو مشكلتك للانضمام لقائمة الانتظار');
    if (!clinic.bookingOpen) throw new BadRequestException('الحجز موقوف حاليًا لهذه العيادة');
    if (!(await this.isClinicFull(clinic.id))) throw new BadRequestException('توجد مقاعد متاحة، يمكنك الحجز مباشرة');
    if ((await this.waiting.count({ where: { userId, clinicId: clinic.id } })) > 0) throw new ConflictException('أنت في قائمة الانتظار بالفعل');

    const mine = await this.appointments.find({ where: { userId, status: In(ACTIVE_APPOINTMENT_STATUSES) } });
    if (mine.some((a) => a.clinicId === clinic.id)) throw new BadRequestException('لديك حجز في هذه العيادة');
    if (mine.length >= RULES.maxClinicsPerVisitor) throw new BadRequestException('الحد الأقصى للحجز عيادتان فقط');

    const entry = await this.waiting.save(this.waiting.create({ userId, clinicId: clinic.id, question }));
    return { id: entry.id, userId, clinicId: clinic.id, question, createdAt: entry.createdAt.toISOString() };
  }

  /** خروج من الانتظار: المنتظر نفسه أو الموظفون */
  async leave(id: string, user: AuthUser) {
    const entry = await this.waiting.findOne({ where: { id } });
    if (!entry) throw new NotFoundException('الطلب غير موجود');
    if (user.kind === 'visitor' && entry.userId !== user.sub) throw new ForbiddenException('لا يمكنك تعديل هذا الطلب');
    await this.waiting.delete({ id });
    return { ok: true };
  }

  // ---------- العرض ----------

  /** كل المنتظرين في كل العيادات مع ترتيب كل واحد داخل عيادته */
  async allViews(): Promise<WaitingView[]> {
    const entries = await this.waiting.find({ relations: { user: true, clinic: true } });
    const byClinic = new Map<string, WaitingEntry[]>();
    for (const e of entries) byClinic.set(e.clinicId, [...(byClinic.get(e.clinicId) ?? []), e]);

    const views: WaitingView[] = [];
    for (const list of byClinic.values()) {
      this.sortEntries(list).forEach((e, index) =>
        views.push({
          id: e.id,
          userId: e.userId,
          clinicId: e.clinicId,
          question: e.question,
          createdAt: e.createdAt.toISOString(),
          userName: e.user.name,
          userStatus: e.user.status,
          clinicName: e.clinic.name,
          position: index + 1,
        }),
      );
    }
    return views;
  }

  /** المستشار يرى منتظري عياداته فقط، وبقية الموظفين يرون الكل */
  async allViewsFor(user: AuthUser): Promise<WaitingView[]> {
    const all = await this.allViews();
    if (user.role !== 'consultant') return all;
    const mine = new Set((await this.clinics.find({ where: { consultantId: user.consultantId ?? '__none__' } })).map((c) => c.id));
    return all.filter((w) => mine.has(w.clinicId));
  }

  async viewsFor(userId: string): Promise<WaitingView[]> {
    return (await this.allViews()).filter((v) => v.userId === userId);
  }

  // ---------- الإضافة من القائمة ----------

  /** قبل الفعالية: يرقّي أول منتظر مؤهل إلى الموعد الشاغر. يُرجع اسمه أو null */
  async promoteIntoSlot(clinicId: string, slotId: string): Promise<string | null> {
    const result = await this.ds.transaction(async (em) => {
      // قفل الموعد حتى لا يُحجز مرتين في نفس اللحظة
      const slot = await em.findOne(Slot, { where: { id: slotId }, lock: { mode: 'pessimistic_write' } });
      if (!slot || slot.status !== 'open') return null;
      if ((await em.count(Appointment, { where: { slotId, status: In(ACTIVE_APPOINTMENT_STATUSES) } })) > 0) return null;

      const entries = this.sortEntries(await em.find(WaitingEntry, { where: { clinicId }, relations: { user: true } }));
      for (const entry of entries) {
        if (!(await this.isEligible(em, entry.userId, clinicId, slot.startTime))) continue; // يتخطى من لديه حجز متعارض في نفس الوقت
        await em.save(em.create(Appointment, { userId: entry.userId, clinicId, slotId, question: entry.question, status: 'booked' }));
        await em.delete(WaitingEntry, { id: entry.id });
        return { visitor: entry.user, time: slot.startTime };
      }
      return null;
    });
    if (!result) return null;

    const clinic = await this.clinics.findOne({ where: { id: clinicId } });
    void this.notifications.sendPromotion(result.visitor, clinic?.name ?? '', result.time);
    return result.visitor.name;
  }

  /**
   * يوم الفعالية: يضيف أول منتظر **حضر فعلًا** (مُسحت تذكرته وسُجّل حضوره) في آخر صف العيادة،
   * بموعد جديد بعد آخر موعد. onlyUserId لإضافة شخص محدد يدويًا. يُرجع اسمه أو null.
   */
  async addToEndOfQueue(clinicId: string, onlyUserId?: string): Promise<string | null> {
    return this.ds.transaction(async (em) => {
      // قفل العيادة حتى لا تُضاف حالتان لنفس الموعد الأخير
      await em.findOne(Clinic, { where: { id: clinicId }, lock: { mode: 'pessimistic_write' } });

      const present = await this.attendance.presentVisitorIds(); // من جدول الحضور
      const times = (await em.find(Slot, { where: { clinicId } })).map((s) => s.startTime).sort();
      const last = times.length ? times[times.length - 1] : RULES.firstSlot;
      const newTime = nextSlotTime(last);

      const entries = this.sortEntries(await em.find(WaitingEntry, { where: { clinicId }, relations: { user: true } }));
      for (const entry of entries) {
        if (onlyUserId && entry.userId !== onlyUserId) continue;
        if (!present.has(entry.userId)) continue; // لم يُسجَّل حضوره في جدول الحضور
        if (!(await this.isEligible(em, entry.userId, clinicId, newTime))) continue;

        const slot = await em.save(em.create(Slot, { clinicId, startTime: newTime, status: 'open' }));
        await em.save(em.create(Appointment, { userId: entry.userId, clinicId, slotId: slot.id, question: entry.question, status: 'booked' }));
        await em.delete(WaitingEntry, { id: entry.id });
        return entry.user.name;
      }
      return null;
    });
  }

  /** عدد المنتظرين في عيادة (لرسالة "لا يوجد من حضر" في شاشة المتابعة) */
  countInClinic(clinicId: string): Promise<number> {
    return this.waiting.count({ where: { clinicId } });
  }

  // ---------- داخلي ----------

  /** العيادة ممتلئة = لا مواعيد مفتوحة شاغرة */
  async isClinicFull(clinicId: string): Promise<boolean> {
    const open = await this.slots.count({ where: { clinicId, status: 'open' } });
    const taken = await this.appointments.count({ where: { clinicId, status: In(ACTIVE_APPOINTMENT_STATUSES) } });
    return open - taken <= 0;
  }

  /** مؤهل للإضافة: لم يتجاوز الحد الأقصى، ولا يملك حجزًا في نفس العيادة، ولا يتعارض موعده مع حجز آخر */
  private async isEligible(em: DataSource['manager'], userId: string, clinicId: string, time?: string): Promise<boolean> {
    const active = await em.find(Appointment, { where: { userId, status: In(ACTIVE_APPOINTMENT_STATUSES) }, relations: { slot: true } });
    if (active.length >= RULES.maxClinicsPerVisitor || active.some((a) => a.clinicId === clinicId)) return false;
    return !time || !active.some((a) => slotsConflict(a.slot.startTime, time));
  }

  /** المؤكِّدون أولًا ثم الأقدم */
  private sortEntries(entries: WaitingEntry[]): WaitingEntry[] {
    const confirmed = (e: WaitingEntry) => Number(e.user.status !== 'registered');
    return [...entries].sort((a, b) => confirmed(b) - confirmed(a) || a.createdAt.getTime() - b.createdAt.getTime());
  }
}
