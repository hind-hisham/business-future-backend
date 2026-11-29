import { EVENT_INFO } from '../common/event-rules';
import { BoothApplication } from '../entities';

/** نص رسالة نجاح التقديم الذي يظهر للعارض في الواجهة (نفس مضمون رسالة الإيميل/واتساب) */
export function registrationOpenText(booth: BoothApplication, ticketNumber: string, venue: string): string {
  return [
    `مرحبًا ${booth.founderName} 👋`,
    `استلمنا طلب مشاركتكم بالبوث «${booth.businessName}» في «${EVENT_INFO.nameAr}».`,
    `🎫 رقم تذكرتكم: ${ticketNumber}`,
    `📅 الموعد: ${EVENT_INFO.dateShort}`,
    `📍 المكان: ${venue}`,
    'سنراجع الطلب ونبلغكم بالقرار. يمكنكم متابعة حالة الطلب من حسابكم على المنصة.',
  ].join('\n');
}
