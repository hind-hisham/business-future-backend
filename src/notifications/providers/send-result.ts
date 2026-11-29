/** نتيجة محاولة إرسال: sent = أُرسلت | skipped = وضع التجربة (المفاتيح غير مضافة) | failed = فشلت */
export interface SendResult {
  status: 'sent' | 'skipped' | 'failed';
  error?: string;
}
