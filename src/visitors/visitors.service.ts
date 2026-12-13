import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AppointmentsService } from '../appointments/appointments.service';
import { AuthService } from '../auth/auth.service';
import { ACTIVE_APPOINTMENT_STATUSES } from '../common/enums';
import { toTicketView, toUserView } from '../common/mappers';
import { AttendeeView, MyDataView, NetworkMemberView, TicketView, UserView } from '../common/views';
import { AttendanceService } from '../attendance/attendance.service';
import { WaitingService } from '../clinics/waiting.service';
import { TicketsService } from '../tickets/tickets.service';
import { Appointment, BoothApplication, Ticket, Visitor } from '../entities';
import { NotificationsService } from '../notifications/notifications.service';
import { registrationContent } from '../notifications/templates';
import { SettingsService } from '../settings/settings.service';
import { RegisterVisitorDto, UpdateNetworkingDto } from './visitors.dto';

// موجودة الآن في common/mappers.ts (أُعيد تصديرها حتى لا تنكسر الاستيرادات القديمة)
export { toTicketView, toUserView };

@Injectable()
export class VisitorsService {
  constructor(
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    @InjectRepository(Ticket) private readonly tickets: Repository<Ticket>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(BoothApplication) private readonly booths: Repository<BoothApplication>,
    private readonly auth: AuthService,
    private readonly jwt: JwtService,
    private readonly notifications: NotificationsService,
    private readonly appointmentsService: AppointmentsService,
    private readonly waiting: WaitingService,
    private readonly settings: SettingsService,
    private readonly ticketsService: TicketsService,
    private readonly attendance: AttendanceService,
  ) {}

  /** تسجيل زائر + إنشاء تذكرته + إرسال رسالة التأكيد (إيميل وواتساب) دون انتظار نتيجتها */
  async register(dto: RegisterVisitorDto) {
    if (!dto.contactConsent) throw new BadRequestException('الموافقة على التواصل مطلوبة لإكمال التسجيل');
    const email = dto.email.toLowerCase().trim();
    if (await this.visitors.findOne({ where: { email } })) throw new ConflictException('هذا البريد مسجّل مسبقًا');
    // البريد الواحد لنوع تسجيل واحد: زائر أو مشارك بوث
    if (await this.booths.findOne({ where: { email } })) throw new ConflictException('هذا البريد مسجّل كمشارك بوث، استخدم بريدًا آخر للتسجيل كزائر');

    const visitor = await this.visitors.save(
      this.visitors.create({
        ...dto,
        email,
        name: dto.name.trim(),
        sector: dto.sector ?? null,
        projectStage: dto.projectStage ?? null,
        source: dto.source ?? null,
        networkingOptIn: dto.networkingOptIn === true,
        linkedinUrl: dto.linkedinUrl?.trim() || null,
        status: 'registered', // التأكيد يتم لاحقًا من رسالة تأكيد الحضور أو من الملف الشخصي
      }),
    );

    const ticket = await this.ticketsService.issue('visitor', visitor.id); // BF26-0001

    void this.notifications.sendRegistration(visitor, ticket);

    return {
      user: toUserView(visitor),
      ticket: toTicketView(ticket),
      // نص رسالة التأكيد نفسه الذي يُرسل على الإيميل والواتساب
      message: registrationContent(visitor.name, ticket.ticketNumber, await this.settings.getVenue()).text,
      accessToken: await this.auth.issueVisitorToken(visitor.id),
    };
  }

  /** بيانات الزائر الكاملة: ملفه وتذكرته وحجوزاته وقوائم انتظاره */
  async myData(userId: string): Promise<MyDataView> {
    const visitor = await this.requireVisitor(userId);
    const ticket = await this.requireTicket(userId);
    return {
      user: toUserView(visitor),
      ticket: toTicketView(ticket),
      appointments: await this.appointmentsService.viewsForVisitor(userId),
      waiting: await this.waiting.viewsFor(userId),
    };
  }

  /** زر "أؤكد حضوري" */
  async confirmAttendance(userId: string): Promise<UserView> {
    const visitor = await this.requireVisitor(userId);
    if (visitor.status === 'registered') {
      visitor.status = 'confirmed';
      await this.visitors.save(visitor);
    }
    return toUserView(visitor);
  }

  /** التأكيد من رابط الرسالة (بدون تسجيل دخول) */
  async confirmByToken(token: string): Promise<UserView> {
    let payload: { sub?: string; purpose?: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('الرابط غير صالح أو منتهي');
    }
    if (payload.purpose !== 'confirm' || !payload.sub) throw new UnauthorizedException('الرابط غير صالح');
    return this.confirmAttendance(payload.sub);
  }

  /** إعادة إرسال التذكرة على بريد الزائر. يُرجع البريد */
  async sendTicket(userId: string): Promise<{ email: string; sent: boolean }> {
    const visitor = await this.requireVisitor(userId);
    const ticket = await this.requireTicket(userId);
    const result = await this.notifications.sendTicketEmail(visitor, ticket);
    // sent=false مع غياب مفاتيح البريد (وضع التجربة): الرسالة سُجّلت في notification_logs
    return { email: visitor.email, sent: result.status === 'sent' };
  }

  // ---------- للموظفين ----------

  /** كل الحاضرين المسجلين مع تذاكرهم وحجوزاتهم النشطة */
  async attendees(): Promise<AttendeeView[]> {
    const visitors = await this.visitors.find({ order: { createdAt: 'ASC' } });
    if (visitors.length === 0) return [];
    const tickets = new Map<string, Ticket>((await this.tickets.find()).filter((t) => t.userId).map((t): [string, Ticket] => [t.userId as string, t]));
    const appts = await this.appointments.find({
      where: { status: In(ACTIVE_APPOINTMENT_STATUSES) },
      relations: { clinic: true, slot: true },
    });
    return visitors.map((v) => ({
      ...toUserView(v),
      ticketNumber: tickets.get(v.id)?.ticketNumber ?? '',
      attendance: tickets.get(v.id)?.attendance ?? 'pending',
      bookings: appts
        .filter((a) => a.userId === v.id)
        .map((a) => ({ clinicName: a.clinic.name, time: a.slot.startTime, status: a.status })),
    }));
  }

  /** مسح التذكرة عند الدخول: يسجّل الحضور */
  async checkIn(userId: string, by?: string): Promise<UserView> {
    await this.requireVisitor(userId);
    await this.attendance.record('visitor', userId, 'manual', by); // يضيفه لجدول الحضور ويحدّث حالته وتذكرته
    return toUserView(await this.requireVisitor(userId));
  }

  /** البحث برقم التذكرة (محتوى الـ QR) */
  async findByTicket(ticketNumber: string): Promise<{ user: UserView; ticket: TicketView }> {
    const ticket = await this.tickets.findOne({ where: { ticketNumber: ticketNumber.trim().toUpperCase() }, relations: { user: true } });
    if (!ticket?.user) throw new NotFoundException('التذكرة غير موجودة');
    return { user: toUserView(ticket.user), ticket: toTicketView(ticket) };
  }

  // ---------- التشبيك (Networking) ----------

  /** من وافقوا على الظهور في قائمة التشبيك ولديهم رابط LinkedIn */
  async network(): Promise<NetworkMemberView[]> {
    const rows = await this.visitors.find({ where: { networkingOptIn: true }, order: { name: 'ASC' } });
    return rows
      .filter((v) => v.linkedinUrl)
      .map((v) => ({
        id: v.id,
        name: v.name,
        category: v.category,
        sector: v.sector ?? undefined,
        city: v.city,
        linkedinUrl: v.linkedinUrl as string,
      }));
  }

  /** الزائر يغيّر رغبته في الظهور ورابطه */
  async updateNetworking(userId: string, dto: UpdateNetworkingDto): Promise<UserView> {
    const visitor = await this.requireVisitor(userId);
    visitor.networkingOptIn = dto.networkingOptIn;
    if (dto.linkedinUrl !== undefined) visitor.linkedinUrl = dto.linkedinUrl.trim() || null;
    await this.visitors.save(visitor);
    return toUserView(visitor);
  }

  // ---------- داخلي ----------

  private async requireVisitor(id: string): Promise<Visitor> {
    const v = await this.visitors.findOne({ where: { id } });
    if (!v) throw new NotFoundException('الزائر غير موجود');
    return v;
  }

  private async requireTicket(userId: string): Promise<Ticket> {
    const t = await this.tickets.findOne({ where: { userId } });
    if (!t) throw new NotFoundException('التذكرة غير موجودة');
    return t;
  }
}
