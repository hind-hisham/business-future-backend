import { IsInt, IsISO8601, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpdateEventSettingsDto {
  /** مكان الفعالية بعد تحديده، يظهر في رسائل التأكيد */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  venue?: string;

  /**
   * الموعد الذي ترسل المنصة قبله رسالة "تأكيد الحضور" (ISO 8601، مثال 2026-12-24T16:30:00+03:00).
   * أرسل null لإلغاء الموعد.
   */
  @IsOptional()
  @IsISO8601()
  confirmationTargetDate?: string | null;

  /** عدد الساعات قبل الموعد المحدد التي تُرسل فيها الرسالة (الافتراضي 24) */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  confirmationHoursBefore?: number;

  /** بعد كم ساعة من إرسال الرسالة يُلغى حجز من لم يؤكد (الافتراضي 12) */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  confirmationWindowHours?: number;
}
