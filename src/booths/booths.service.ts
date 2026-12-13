import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { samePhone } from '../common/phone';
import { AttendanceService } from '../attendance/attendance.service';
import { toTicketView } from '../common/mappers';
import { BoothApplication, Ticket, Visitor } from '../entities';
import { NotificationsService } from '../notifications/notifications.service';
import { registrationOpenText } from './booths.text';
import { SettingsService } from '../settings/settings.service';
import { TicketsService } from '../tickets/tickets.service';
import { SetBoothStatusDto, SubmitBoothDto } from './booths.dto';

const toView = (b: BoothApplication) => ({
  ...b,
  adminNote: b.adminNote ?? undefined,
  boothNumber: b.boothNumber ?? undefined,
  createdAt: b.createdAt.toISOString(),
});

/**
 * طلب البوث هو حساب مشارك البوث: له تذكرته وبروفايله.
 * مشارك البوث لا يحجز العيادات (صلاحية الحجز للزائر فقط)، ولا يقدّم أكثر من طلب بوث واحد.
 */
@Injectable()
export class BoothsService {
  constructor(
    @InjectRepository(BoothApplication) private readonly booths: Repository<BoothApplication>,
    @InjectRepository(Ticket) private readonly tickets: Repository<Ticket>,
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    private readonly notifications: NotificationsService,
    private readonly ticketsService: TicketsService,
    private readonly auth: AuthService,
    private readonly settings: SettingsService,
    private readonly attendance: AttendanceService,
  ) {}

  // ---------- التسجيل (عام) ----------

  /** تقديم طلب بوث: ينشئ الحساب والتذكرة ويُرجع رمز الجلسة. طلب واحد فقط لكل بريد/جوال */
  async submit(dto: SubmitBoothDto) {
    const email = dto.email.toLowerCase().trim();
    await this.assertNoExistingApplication(email, dto.phone);
    // البريد الواحد لنوع تسجيل واحد: زائر أو مشارك بوث
    if (await this.visitors.findOne({ where: { email } })) {
      throw new ConflictException('هذا البريد مسجّل كزائر، استخدم بريدًا آخر للتسجيل كمشارك بوث');
    }

    const booth = await this.booths.save(this.booths.create({ ...dto, email, status: 'submitted' }));
    const ticket = await this.ticketsService.issue('exhibitor', booth.id); // BX26-0001
    void this.notifications.sendBoothRegistration(booth, ticket);

    return {
      booth: toView(booth),
      ticket: toTicketView(ticket),
      message: registrationOpenText(booth, ticket.ticketNumber, await this.settings.getVenue()),
      accessToken: await this.auth.issueExhibitorToken(booth.id),
    };
  }

  // ---------- بروفايل مشارك البوث ----------

  /** طلبه وحالته ورقم البوث وتذكرته */
  async mine(boothId: string) {
    const booth = await this.requireBooth(boothId);
    const ticket = await this.tickets.findOne({ where: { boothId } });
    if (!ticket) throw new NotFoundException('التذكرة غير موجودة');
    return { booth: toView(booth), ticket: toTicketView(ticket) };
  }

  /** إرسال التذكرة إلى بريد العارض */
  async sendTicket(boothId: string) {
    const booth = await this.requireBooth(boothId);
    const ticket = await this.tickets.findOneOrFail({ where: { boothId } });
    const result = await this.notifications.sendBoothTicketEmail(booth, ticket);
    return { email: booth.email, sent: result.status === 'sent' };
  }

  // ---------- الإدارة ----------

  async list() {
    return (await this.booths.find({ order: { createdAt: 'DESC' } })).map(toView);
  }

  /** تغيير حالة الطلب، ويُبلَّغ المتقدم (إيميل + واتساب) عند حالات: طلب معلومات / قبول / رفض / تخصيص */
  async setStatus(id: string, dto: SetBoothStatusDto) {
    const booth = await this.requireBooth(id);
    const note = dto.note?.trim();
    // طلب معلومات إضافية: يجب أن توضّح الإدارة المطلوب بالتحديد
    if (dto.status === 'needs_info' && !note) throw new BadRequestException('اكتب المعلومات الإضافية المطلوبة من المتقدم');
    booth.status = dto.status;
    if (note) booth.adminNote = note;
    if (dto.boothNumber !== undefined) booth.boothNumber = dto.boothNumber.trim() || null;
    await this.booths.save(booth);
    void this.notifications.sendBoothStatus(booth);
    return toView(booth);
  }

  // ---------- يوم الفعالية ----------

  /** قائمة العارضين لشاشة الاستقبال (بيانات مختصرة) */
  async checkInList() {
    const rows = await this.tickets.find({ where: {}, relations: { booth: true } });
    return rows
      .filter((t) => t.booth)
      .map((t) => ({
        id: t.booth!.id,
        businessName: t.booth!.businessName,
        founderName: t.booth!.founderName,
        phone: t.booth!.phone,
        status: t.booth!.status,
        boothNumber: t.booth!.boothNumber ?? undefined,
        ticketNumber: t.ticketNumber,
        attendance: t.attendance,
      }));
  }

  /** تسجيل حضور العارض عند الدخول */
  async checkIn(boothId: string, by?: string) {
    await this.requireBooth(boothId);
    await this.attendance.record('exhibitor', boothId, 'manual', by); // جدول الحضور + تذكرة العارض
    return { ok: true };
  }

  // ---------- داخلي ----------

  private async requireBooth(id: string): Promise<BoothApplication> {
    const booth = await this.booths.findOne({ where: { id } });
    if (!booth) throw new NotFoundException('الطلب غير موجود');
    return booth;
  }

  /** يمنع تكرار الطلب بنفس البريد أو نفس رقم الجوال (بعد توحيد صيغته) */
  private async assertNoExistingApplication(email: string, phone: string) {
    const last9 = phone.replace(/\D/g, '').slice(-9);
    const candidates = await this.booths
      .createQueryBuilder('b')
      .where('b.email = :email', { email })
      .orWhere('b.phone LIKE :tail', { tail: `%${last9}` })
      .getMany();
    if (candidates.some((b) => b.email === email || samePhone(b.phone, phone))) {
      throw new ConflictException('لديك طلب بوث مسجّل بالفعل، ولا يمكن تقديم أكثر من طلب. ادخل إلى حسابك لمتابعته');
    }
  }
}
