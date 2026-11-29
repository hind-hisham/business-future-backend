import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CONFIRMATION_DEFAULTS, EVENT_INFO } from '../common/event-rules';
import { Setting } from '../entities';
import { UpdateEventSettingsDto } from './settings.dto';

const KEY = {
  venue: 'venue',
  targetDate: 'confirmation_target_date',
  hoursBefore: 'confirmation_hours_before',
  windowHours: 'confirmation_window_hours',
  sentAt: 'confirmation_sent_at',
  autoCancelDoneAt: 'confirmation_auto_cancel_done_at',
};

export interface ConfirmationSettings {
  /** الموعد المرجعي (يُحدَّد لاحقًا). null = لم يُحدَّد فلا تُرسل الرسائل تلقائيًا */
  targetDate: string | null;
  hoursBefore: number;
  /** بعد كم ساعة من إرسال الرسالة يُلغى حجز من لم يؤكد */
  windowHours: number;
  sentAt: string | null;
  autoCancelDoneAt: string | null;
}

/** إعدادات يغيّرها فريق الإدارة بدون تعديل الكود: المكان وموعد رسالة تأكيد الحضور */
@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(Setting) private readonly repo: Repository<Setting>,
    private readonly config: ConfigService,
  ) {}

  private async get(key: string): Promise<string | null> {
    return (await this.repo.findOne({ where: { key } }))?.value ?? null;
  }

  /** value = null يحذف الإعداد */
  private async set(key: string, value: string | null) {
    if (value === null) await this.repo.delete({ key });
    else await this.repo.save({ key, value });
  }

  async getVenue(): Promise<string> {
    return (await this.get(KEY.venue)) ?? EVENT_INFO.defaultVenue;
  }

  async getConfirmation(): Promise<ConfirmationSettings> {
    return {
      targetDate: await this.get(KEY.targetDate),
      hoursBefore: Number((await this.get(KEY.hoursBefore)) ?? CONFIRMATION_DEFAULTS.hoursBefore),
      windowHours: Number((await this.get(KEY.windowHours)) ?? CONFIRMATION_DEFAULTS.windowHours),
      sentAt: await this.get(KEY.sentAt),
      autoCancelDoneAt: await this.get(KEY.autoCancelDoneAt),
    };
  }

  async markConfirmationSent() {
    await this.set(KEY.sentAt, new Date().toISOString());
  }

  async markAutoCancelDone() {
    await this.set(KEY.autoCancelDoneAt, new Date().toISOString());
  }

  /** الإعدادات العامة التي تظهر للواجهة */
  async getPublic() {
    const c = await this.getConfirmation();
    return {
      venue: await this.getVenue(),
      confirmation: { targetDate: c.targetDate, hoursBefore: c.hoursBefore },
    };
  }

  async update(dto: UpdateEventSettingsDto) {
    if (dto.venue !== undefined) await this.set(KEY.venue, dto.venue);
    if (dto.confirmationHoursBefore !== undefined) await this.set(KEY.hoursBefore, String(dto.confirmationHoursBefore));
    if (dto.confirmationWindowHours !== undefined) await this.set(KEY.windowHours, String(dto.confirmationWindowHours));
    if (dto.confirmationTargetDate !== undefined) {
      await this.set(KEY.targetDate, dto.confirmationTargetDate);
      // تغيير الموعد يعيد تهيئة الإرسال والإلغاء التلقائي
      await this.set(KEY.sentAt, null);
      await this.set(KEY.autoCancelDoneAt, null);
    }
    return this.getPublic();
  }

  /** أول عنوان في FRONTEND_URL، لبناء روابط الرسائل */
  getFrontendUrl(): string {
    return this.config.get<string>('FRONTEND_URL', 'http://localhost:3000').split(',')[0].trim().replace(/\/$/, '');
  }
}
