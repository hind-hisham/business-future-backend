import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizePhone } from '../../common/phone';
import { SendResult } from './send-result';

export interface WhatsAppMessage {
  /** رقم المستلم بأي صيغة (05xxxxxxxx أو +966...) */
  to: string;
  /** مفتاح القالب، مثل "registration"، ويقابله WHATSAPP_TEMPLATE_REGISTRATION في .env */
  template: string;
  /** النص الكامل (يُستخدم إن لم يُحدَّد قالب معتمد) */
  text: string;
  /** قيم متغيرات القالب {{1}} {{2}} ... بالترتيب */
  params: string[];
}

/**
 * إرسال واتساب عبر WhatsApp Business Cloud API (Meta).
 * بدون WHATSAPP_TOKEN و WHATSAPP_PHONE_NUMBER_ID يعمل في وضع التجربة ويُرجع status = "skipped".
 *
 * - إن وُجد اسم قالب معتمد في .env يُرسل كـ template message (مطلوب للرسائل التي تبدؤها المنصة).
 * - وإلا يُرسل كنص عادي (يعمل فقط خلال 24 ساعة من آخر رسالة من المستخدم).
 */
@Injectable()
export class WhatsAppProvider {
  private readonly logger = new Logger(WhatsAppProvider.name);

  constructor(private readonly config: ConfigService) {}

  get configured(): boolean {
    return !!this.config.get<string>('WHATSAPP_TOKEN') && !!this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID');
  }

  async send(message: WhatsAppMessage): Promise<SendResult> {
    const to = normalizePhone(message.to, this.config.get<string>('WHATSAPP_DEFAULT_COUNTRY_CODE', '966'));
    if (!this.configured) {
      this.logger.warn(`[dry-run] whatsapp to ${to}: ${message.template}`);
      return { status: 'skipped' };
    }

    const version = this.config.get<string>('WHATSAPP_API_VERSION', 'v21.0');
    const phoneId = this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID');
    const url = `https://graph.facebook.com/${version}/${phoneId}/messages`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.get<string>('WHATSAPP_TOKEN')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(this.buildPayload(to, message)),
      });
      if (!response.ok) {
        const body = await response.text();
        this.logger.error(`whatsapp to ${to} failed (${response.status}): ${body}`);
        return { status: 'failed', error: `HTTP ${response.status}: ${body}` };
      }
      return { status: 'sent' };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`whatsapp to ${to} failed: ${reason}`);
      return { status: 'failed', error: reason };
    }
  }

  private buildPayload(to: string, message: WhatsAppMessage) {
    const templateName = this.config.get<string>(`WHATSAPP_TEMPLATE_${message.template.toUpperCase()}`);
    if (templateName) {
      return {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: templateName,
          language: { code: this.config.get<string>('WHATSAPP_TEMPLATE_LANG', 'ar') },
          components: [{ type: 'body', parameters: message.params.map((text) => ({ type: 'text', text })) }],
        },
      };
    }
    return { messaging_product: 'whatsapp', to, type: 'text', text: { body: message.text } };
  }
}
