import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type Mail from 'nodemailer/lib/mailer';
import { SendResult } from './send-result';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: Mail.Attachment[];
}

/**
 * إرسال الإيميل عبر SMTP (nodemailer).
 * بدون SMTP_HOST يعمل في وضع التجربة (dry-run): لا يُرسل شيئًا ويُرجع status = "skipped".
 * بمجرد إضافة إعدادات SMTP في .env يبدأ الإرسال الفعلي بدون أي تعديل في الكود.
 */
@Injectable()
export class EmailProvider {
  private readonly logger = new Logger(EmailProvider.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ConfigService) {}

  get configured(): boolean {
    return !!this.config.get<string>('SMTP_HOST');
  }

  async send(message: EmailMessage): Promise<SendResult> {
    if (!this.configured) {
      this.logger.warn(`[dry-run] email to ${message.to}: ${message.subject}`);
      return { status: 'skipped' };
    }
    try {
      await this.getTransporter().sendMail({
        from: this.config.get<string>('MAIL_FROM') || this.config.get<string>('SMTP_USER'),
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
        attachments: message.attachments,
      });
      return { status: 'sent' };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`email to ${message.to} failed: ${reason}`);
      return { status: 'failed', error: reason };
    }
  }

  private getTransporter(): nodemailer.Transporter {
    if (!this.transporter) {
      const user = this.config.get<string>('SMTP_USER');
      this.transporter = nodemailer.createTransport({
        host: this.config.get<string>('SMTP_HOST'),
        port: Number(this.config.get('SMTP_PORT', 587)),
        secure: this.config.get('SMTP_SECURE', 'false') === 'true',
        auth: user ? { user, pass: this.config.get<string>('SMTP_PASS') } : undefined,
      });
    }
    return this.transporter;
  }
}
