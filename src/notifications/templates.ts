import { EVENT_INFO } from '../common/event-rules';
import { BoothStatus } from '../common/enums';

// نصوص الرسائل (إيميل وواتساب). عدّل الصياغة من هنا فقط.
// waParams = قيم متغيرات قالب واتساب المعتمد {{1}} {{2}}... بنفس هذا الترتيب.

export type TemplateKey = 'registration' | 'confirmation_request' | 'promotion' | 'booth_registration' | 'booth_status' | 'test';

export interface MessageContent {
  subject: string;
  /** نص عادي: يُستخدم في واتساب وكنسخة نصية للإيميل */
  text: string;
  /** نسخة HTML للإيميل */
  html: string;
  waParams: string[];
}

/** غلاف HTML موحد للإيميلات (عربي RTL) */
function layout(title: string, body: string): string {
  return `<!doctype html><html dir="rtl" lang="ar"><body style="margin:0;background:#f1f5f9;font-family:Tahoma,Arial,sans-serif;">
  <div style="max-width:520px;margin:24px auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:#0c6b54;color:#ffffff;padding:20px 24px;">
      <div style="font-size:12px;opacity:.8;">${EVENT_INFO.organizer}</div>
      <div style="font-size:20px;font-weight:bold;">${title}</div>
    </div>
    <div style="padding:24px;color:#1e293b;line-height:1.9;font-size:15px;">${body}</div>
  </div></body></html>`;
}

const button = (href: string, label: string) =>
  `<p style="text-align:center;margin:24px 0;"><a href="${href}" style="background:#0e8567;color:#ffffff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:bold;">${label}</a></p>`;

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** رسالة التأكيد بعد التسجيل: اسم الفعالية والموعد والمكان وطلب إبلاغنا عند التعذر. الإيميل يتضمن التذكرة وQR */
export function registrationContent(name: string, ticketNumber: string, venue: string): MessageContent {
  const text = [
    `مرحبًا ${name} 👋`,
    `تم تسجيلك في «${EVENT_INFO.nameAr}».`,
    `📅 الموعد: ${EVENT_INFO.dateShort}`,
    `📍 المكان: ${venue}`,
    'إذا تعذّر عليك الحضور فنرجو إبلاغنا لنتيح مقعدك لغيرك.',
  ].join('\n');

  const html = layout(
    'تأكيد التسجيل',
    `<p>مرحبًا <b>${escapeHtml(name)}</b> 👋</p>
     <p>تم تسجيلك في «${EVENT_INFO.nameAr}».</p>
     <p>📅 الموعد: <b>${EVENT_INFO.dateShort}</b><br>📍 المكان: <b>${escapeHtml(venue)}</b></p>
     <div style="text-align:center;border:1px dashed #94a3b8;border-radius:12px;padding:16px;margin:20px 0;">
       <div style="color:#64748b;font-size:13px;">رقم التذكرة</div>
       <div style="font-family:monospace;font-size:22px;font-weight:bold;margin:4px 0 12px;">${ticketNumber}</div>
       <img src="cid:ticket-qr" alt="QR" width="180" height="180" style="display:inline-block;">
       <div style="color:#64748b;font-size:12px;margin-top:8px;">أبرز هذا الرمز عند الاستقبال يوم الفعالية</div>
     </div>
     <p>إذا تعذّر عليك الحضور فنرجو إبلاغنا لنتيح مقعدك لغيرك.</p>`,
  );

  return { subject: `تذكرتك في ${EVENT_INFO.nameAr}`, text, html, waParams: [name, EVENT_INFO.dateShort, venue] };
}

/** بعد تسجيل مشارك بوث: تذكرته (QR) ورابط متابعة طلبه، والتذكير بأنه لا يحجز العيادات */
export function boothRegistrationContent(founderName: string, businessName: string, ticketNumber: string, venue: string): MessageContent {
  const text = [
    `مرحبًا ${founderName} 👋`,
    `استلمنا طلب مشاركتكم بالبوث «${businessName}» في «${EVENT_INFO.nameAr}».`,
    `🎫 رقم تذكرتكم: ${ticketNumber}`,
    `📅 الموعد: ${EVENT_INFO.dateShort}`,
    `📍 المكان: ${venue}`,
    'سنراجع الطلب ونبلغكم بالقرار. يمكنكم متابعة حالة الطلب من حسابكم على المنصة بالبريد ورقم الجوال.',
  ].join('\n');

  const html = layout(
    'استلام طلب البوث',
    `<p>مرحبًا <b>${escapeHtml(founderName)}</b> 👋</p>
     <p>استلمنا طلب مشاركتكم بالبوث «<b>${escapeHtml(businessName)}</b>» في «${EVENT_INFO.nameAr}».</p>
     <p>📅 الموعد: <b>${EVENT_INFO.dateShort}</b><br>📍 المكان: <b>${escapeHtml(venue)}</b></p>
     <div style="text-align:center;border:1px dashed #94a3b8;border-radius:12px;padding:16px;margin:20px 0;">
       <div style="color:#64748b;font-size:13px;">رقم تذكرة العارض</div>
       <div style="font-family:monospace;font-size:22px;font-weight:bold;margin:4px 0 12px;">${ticketNumber}</div>
       <img src="cid:ticket-qr" alt="QR" width="180" height="180" style="display:inline-block;">
     </div>
     <p>سنراجع الطلب ونبلغكم بالقرار، ويمكنكم متابعة حالته من حسابكم على المنصة.</p>`,
  );

  return { subject: `استلام طلب البوث - ${EVENT_INFO.nameAr}`, text, html, waParams: [founderName, businessName, ticketNumber] };
}

/** طلب تأكيد الحضور (تُرسل قبل الموعد المحدد بـ 24 ساعة) */
export function confirmationRequestContent(name: string, link: string): MessageContent {
  const text = [
    `مرحبًا ${name} 👋`,
    `نذكّرك بحضور «${EVENT_INFO.nameAr}» يوم ${EVENT_INFO.dateShort}.`,
    'يرجى تأكيد حضورك من الرابط التالي، وإلا قد يُلغى حجزك في العيادات لإتاحته لغيرك:',
    link,
  ].join('\n');

  const html = layout(
    'تأكيد الحضور',
    `<p>مرحبًا <b>${escapeHtml(name)}</b> 👋</p>
     <p>نذكّرك بحضور «${EVENT_INFO.nameAr}» يوم <b>${EVENT_INFO.dateShort}</b>.</p>
     <p>يرجى تأكيد حضورك، وإلا قد يُلغى حجزك في العيادات لإتاحته لغيرك.</p>
     ${button(link, 'أؤكد حضوري')}`,
  );

  return { subject: `أكّد حضورك في ${EVENT_INFO.nameAr}`, text, html, waParams: [name, link] };
}

/** إشعار: توفر مقعد وتمت ترقيتك من قائمة الانتظار */
export function promotionContent(name: string, clinicName: string, time: string): MessageContent {
  const text = [
    `مرحبًا ${name} 👋`,
    `توفر لك مقعد في عيادة «${clinicName}» وتم حجزه لك الساعة ${time}.`,
    `يوم ${EVENT_INFO.dateShort}.`,
  ].join('\n');

  const html = layout(
    'توفر مقعد في العيادة',
    `<p>مرحبًا <b>${escapeHtml(name)}</b> 👋</p>
     <p>توفر لك مقعد في عيادة «<b>${escapeHtml(clinicName)}</b>» وتم حجزه لك الساعة <b>${time}</b>.</p>
     <p>يوم ${EVENT_INFO.dateShort}.</p>`,
  );

  return { subject: `تم حجز مقعدك في عيادة ${clinicName}`, text, html, waParams: [name, clinicName, time] };
}

const BOOTH_STATUS_TEXT: Partial<Record<BoothStatus, string>> = {
  needs_info: 'نحتاج منكم معلومات إضافية لاستكمال دراسة طلبكم',
  accepted: 'تم قبول طلبكم، وسنتواصل معكم لتحديد رقم البوث',
  rejected: 'نعتذر، لم نتمكن من قبول طلبكم هذه المرة',
  assigned: 'تم تخصيص البوث لكم',
};

/** هل نرسل إشعارًا عند تغيير حالة الطلب إلى هذه الحالة؟ */
export const boothStatusNotifies = (status: BoothStatus) => status in BOOTH_STATUS_TEXT;

/** إشعار لصاحب طلب البوث عند تغيّر حالة طلبه */
export function boothStatusContent(founder: string, businessName: string, status: BoothStatus, boothNumber?: string | null, note?: string | null): MessageContent {
  // عند طلب معلومات إضافية نُلحق نص الإدارة بما هو مطلوب بالتحديد
  const noteText = status === 'needs_info' && note ? ` — المطلوب: ${note}` : '';
  const statusText = `${BOOTH_STATUS_TEXT[status] ?? 'تم تحديث حالة طلبكم'}${boothNumber ? ` (رقم البوث: ${boothNumber})` : ''}${noteText}`;
  const text = [`مرحبًا ${founder}،`, `بخصوص طلب البوث لمشروع «${businessName}»:`, statusText].join('\n');

  const html = layout(
    'طلب البوث',
    `<p>مرحبًا <b>${escapeHtml(founder)}</b>،</p>
     <p>بخصوص طلب البوث لمشروع «<b>${escapeHtml(businessName)}</b>»:</p>
     <p style="background:#f1f5f9;border-radius:8px;padding:12px;">${escapeHtml(statusText)}</p>`,
  );

  return { subject: `طلب البوث: ${businessName}`, text, html, waParams: [businessName, statusText] };
}

/** رسالة اختبار للتأكد من عمل المفاتيح */
export function testContent(): MessageContent {
  const text = `رسالة اختبار من ${EVENT_INFO.nameAr}. إن وصلتك فالإعدادات صحيحة ✅`;
  return { subject: `اختبار الإرسال — ${EVENT_INFO.nameAr}`, text, html: layout('اختبار الإرسال', `<p>${text}</p>`), waParams: [] };
}
