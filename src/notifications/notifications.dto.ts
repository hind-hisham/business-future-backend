import { IsIn, IsString, MinLength } from 'class-validator';

export class TestNotificationDto {
  /** القناة المراد اختبارها */
  @IsIn(['email', 'whatsapp'])
  channel: 'email' | 'whatsapp';

  /** البريد (للإيميل) أو رقم الجوال (للواتساب) */
  @IsString()
  @MinLength(5)
  to: string;
}
