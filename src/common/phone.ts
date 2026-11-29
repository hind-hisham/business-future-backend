/**
 * يحوّل رقم الجوال إلى الصيغة الدولية بدون "+" كما يطلبها واتساب.
 * 0551234567 ← 966551234567 | +966551234567 ← 966551234567
 */
export function normalizePhone(phone: string, defaultCountryCode = '966'): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = defaultCountryCode + digits.slice(1);
  else if (digits.length === 9 && digits.startsWith('5')) digits = defaultCountryCode + digits;
  return digits;
}

/** مقارنة رقمين بعد التطبيع (لتسجيل دخول الزائر) */
export function samePhone(a: string, b: string): boolean {
  return normalizePhone(a) === normalizePhone(b);
}
