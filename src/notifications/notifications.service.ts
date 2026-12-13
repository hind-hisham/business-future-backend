import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as QRCode from 'qrcode';
import type Mail from 'nodemailer/lib/mailer';
import { Repository } from 'typeorm';
import { BoothApplication, NotificationLog, Ticket, Visitor } from '../entities';
import { SettingsService } from '../settings/settings.service';
import { EmailProvider } from './providers/email.provider';
import { SendResult } from './providers/send-result';
import { WhatsAppProvider } from './providers/whatsapp.provider';
import {
  boothRegistrationContent,
  boothStatusContent,
  boothStatusNotifies,
  confirmationRequestContent,
  MessageContent,
  promotionContent,
  registrationContent,
  TemplateKey,
  testContent,
} from './templates';

type Channel = 'email' | 'whatsapp';

/**
 * نقطة الإرسال الوحيدة في المنصة. كل دوال send* لا ترمي أخطاء أبدًا:
 * أي فشل يُسجَّل في notification_logs ولا يوقف العملية الأصلية (مثل التسجيل أو الحجز).
 * مع غياب المفاتيح تُسجَّل الرسائل بحالة "skipped" وتعمل المنصة كاملة.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(NotificationLog) private readonly logs: Repository<NotificationLog>,
    private readonly email: EmailProvider,
    private readonly whatsapp: WhatsAppProvider,
    private readonly settings: SettingsService,
    private readonly jwt: JwtService,
  ) {}

  /** حالة الإعداد: هل المفاتيح مضافة؟ */
  status() {
    return {
      email: { configured: this.email.configured, mode: this.email.configured ? 'live' : 'dry-run' },
      whatsapp: { configured: this.whatsapp.configured, mode: this.whatsapp.configured ? 'live' : 'dry-run' },
    };
  }

  recentLogs(limit = 50) {
    return this.logs.find({ order: { id: 'DESC' }, take: Math.min(limit, 200) });
  }

  // ---------- رسائل الزوار ----------

  /** بعد التسجيل: إيميل بالتذكرة وQR + واتساب برسالة التأكيد */
  async sendRegistration(visitor: Visitor, ticket: Ticket) {
    const content = registrationContent(visitor.name, ticket.ticketNumber, await this.settings.getVenue());
    const qr = await this.qrAttachment(ticket.qrValue);
    await Promise.all([
      this.dispatch('email', visitor.email, 'registration', content, qr ? [qr] : undefined),
      this.dispatch('whatsapp', visitor.phone, 'registration', content),
    ]);
  }

  /** إعادة إرسال التذكرة على الإيميل فقط (زر "إرسال التذكرة إلى بريدي") */
  async sendTicketEmail(visitor: Visitor, ticket: Ticket): Promise<SendResult> {
    const content = registrationContent(visitor.name, ticket.ticketNumber, await this.settings.getVenue());
    const qr = await this.qrAttachment(ticket.qrValue);
    return this.dispatch('email', visitor.email, 'registration', content, qr ? [qr] : undefined);
  }

  /** طلب تأكيد الحضور (إيميل + واتساب) مع رابط تأكيد صالح 30 يومًا */
  async sendConfirmationRequest(visitor: Visitor) {
    const token = await this.jwt.signAsync({ sub: visitor.id, purpose: 'confirm' }, { expiresIn: '30d' });
    const link = `${this.settings.getFrontendUrl()}/confirm?token=${token}`;
    const content = confirmationRequestContent(visitor.name, link);
    await Promise.all([
      this.dispatch('email', visitor.email, 'confirmation_request', content),
      this.dispatch('whatsapp', visitor.phone, 'confirmation_request', content),
    ]);
  }

  /** ترقية من قائمة الانتظار: "توفر لك مقعد" */
  async sendPromotion(visitor: Visitor, clinicName: string, time: string) {
    const content = promotionContent(visitor.name, clinicName, time);
    await Promise.all([
      this.dispatch('email', visitor.email, 'promotion', content),
      this.dispatch('whatsapp', visitor.phone, 'promotion', content),
    ]);
  }

  // ---------- رسائل العارضين ----------

  /** بعد تسجيل مشارك البوث: إيميل بتذكرته وQR + واتساب */
  async sendBoothRegistration(booth: BoothApplication, ticket: Ticket) {
    const content = boothRegistrationContent(booth.founderName, booth.businessName, ticket.ticketNumber, await this.settings.getVenue());
    const qr = await this.qrAttachment(ticket.qrValue);
    await Promise.all([
      this.dispatch('email', booth.email, 'booth_registration', content, qr ? [qr] : undefined),
      this.dispatch('whatsapp', booth.phone, 'booth_registration', content),
    ]);
  }

  /** إعادة إرسال تذكرة العارض على الإيميل */
  async sendBoothTicketEmail(booth: BoothApplication, ticket: Ticket): Promise<SendResult> {
    const content = boothRegistrationContent(booth.founderName, booth.businessName, ticket.ticketNumber, await this.settings.getVenue());
    const qr = await this.qrAttachment(ticket.qrValue);
    return this.dispatch('email', booth.email, 'booth_registration', content, qr ? [qr] : undefined);
  }

  /** عند تغيير حالة طلب بوث (طلب معلومات / قبول / رفض / تخصيص) */
  async sendBoothStatus(booth: BoothApplication) {
    if (!boothStatusNotifies(booth.status)) return;
    const content = boothStatusContent(booth.founderName, booth.businessName, booth.status, booth.boothNumber, booth.adminNote);
    await Promise.all([
      this.dispatch('email', booth.email, 'booth_status', content),
      this.dispatch('whatsapp', booth.phone, 'booth_status', content),
    ]);
  }

  // ---------- اختبار ----------

  /** رسالة اختبار للتأكد من المفاتيح (للإدارة) */
  sendTest(channel: Channel, to: string): Promise<SendResult> {
    return this.dispatch(channel, to, 'test', testContent());
  }

  // ---------- داخلي ----------

  /** يرسل عبر القناة المطلوبة ويسجّل النتيجة. لا يرمي أخطاء */
  private async dispatch(
    channel: Channel,
    to: string,
    template: TemplateKey,
    content: MessageContent,
    attachments?: Mail.Attachment[],
  ): Promise<SendResult> {
    let result: SendResult;
    try {
      result =
        channel === 'email'
          ? await this.email.send({ to, subject: content.subject, text: content.text, html: content.html, attachments })
          : await this.whatsapp.send({ to, template, text: content.text, params: content.waParams });
    } catch (error) {
      result = { status: 'failed', error: error instanceof Error ? error.message : String(error) };
    }

    try {
      await this.logs.save(
        this.logs.create({
          channel,
          recipient: to,
          template,
          subject: channel === 'email' ? content.subject : null,
          body: content.text,
          status: result.status,
          error: result.error ?? null,
        }),
      );
    } catch (error) {
      this.logger.error(`failed to write notification log: ${error}`);
    }
    return result;
  }

  private async qrAttachment(value: string): Promise<Mail.Attachment | null> {
    try {
      const content = await QRCode.toBuffer(value, { width: 300, margin: 1 });
      return { filename: 'ticket-qr.png', content, cid: 'ticket-qr' };
    } catch (error) {
      this.logger.error(`qr generation failed: ${error}`);
      return null;
    }
  }
}
