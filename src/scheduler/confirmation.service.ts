import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppointmentsService } from '../appointments/appointments.service';
import { Visitor } from '../entities';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';

const HOUR_MS = 3_600_000;

/**
 * رسالة تأكيد الحضور:
 *  - تُرسل قبل موعد الفعالية بـ hoursBefore ساعة (الافتراضي 24) لمن لم يؤكد.
 *  - بعد windowHours ساعة تُلغى حجوزات من لم يؤكد ويُرقّى المنتظرون.
 * الموعد المرجعي (targetDate) تحدده الإدارة من PATCH /settings/event. بدونه لا يحدث شيء تلقائيًا.
 */
@Injectable()
export class ConfirmationService {
  private readonly logger = new Logger(ConfirmationService.name);

  constructor(
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    private readonly appointments: AppointmentsService,
  ) {}

  /** يفحص كل 5 دقائق إن حان الإرسال أو الإلغاء */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async tick() {
    try {
      const c = await this.settings.getConfirmation();
      if (!c.targetDate) return;
      const target = new Date(c.targetDate).getTime();
      const now = Date.now();

      if (!c.sentAt && now >= target - c.hoursBefore * HOUR_MS) {
        const count = await this.sendRequests();
        this.logger.log(`أُرسلت رسائل تأكيد الحضور إلى ${count} زائر`);
      } else if (c.sentAt && !c.autoCancelDoneAt && now >= new Date(c.sentAt).getTime() + c.windowHours * HOUR_MS) {
        const r = await this.appointments.autoCancelUnconfirmed();
        this.logger.log(`إلغاء تلقائي: ${r.cancelled} حجز، ترقية ${r.promoted}`);
      }
    } catch (err) {
      this.logger.error('فشل فحص تأكيد الحضور', err as Error);
    }
  }

  /** يرسل رسالة التأكيد لكل من لم يؤكد بعد. يُرجع عدد المستلمين */
  async sendRequests(): Promise<number> {
    const pending = await this.visitors.find({ where: { status: 'registered' } });
    for (const visitor of pending) await this.notifications.sendConfirmationRequest(visitor);
    await this.settings.markConfirmationSent();
    return pending.length;
  }

  async status() {
    return { ...(await this.settings.getConfirmation()), pendingConfirmation: await this.visitors.count({ where: { status: 'registered' } }) };
  }
}
