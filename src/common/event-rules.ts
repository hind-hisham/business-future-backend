// قواعد الفعالية والحجز. عدّل القيم هنا فقط.

export const RULES = {
  maxClinicsPerVisitor: 2, // الحد الأقصى للعيادات لكل زائر
  questionMaxLength: 200, // حد السؤال أو المشكلة
  slotDurationMin: 10, // مدة الاستشارة
  transitionMin: 2, // وقت الانتقال بين الجلسات
  firstSlot: '19:00', // بداية أول موعد
  defaultSessionsPerClinic: 10,
};

// بيانات الفعالية المستخدمة في الرسائل (إيميل / واتساب)
export const EVENT_INFO = {
  nameAr: 'منصة مستقبل الأعمال',
  dateShort: 'الجمعة 25/12/2026',
  city: 'جدة',
  organizer: 'منظمة أثر نفير — مكتب الفعاليات وبناء العلاقات',
  defaultVenue: 'سيُعلن المكان قريبًا', // يُستبدل بقيمة الإعدادات عند تحديد المكان (PATCH /settings/event)
};

// إعدادات رسالة "تأكيد الحضور" الافتراضية (يمكن تغييرها من لوحة الإدارة عبر /settings/event)
export const CONFIRMATION_DEFAULTS = {
  hoursBefore: 24, // تُرسل قبل الموعد المحدد بـ 24 ساعة
  windowHours: 12, // بعد إرسالها بهذه المدة يُلغى حجز من لم يؤكد
};

// يفتح نموذج التقييم (feedback) من بداية يوم الفعالية بتوقيت السعودية. يمكن تغييره من .env: FEEDBACK_OPENS_AT
export const FEEDBACK_OPENS_AT = '2026-12-25T00:00:00+03:00';
