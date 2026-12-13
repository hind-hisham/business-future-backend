import { IsIn, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CheckInDto {
  @IsIn(['visitor', 'exhibitor'])
  kind: 'visitor' | 'exhibitor';

  @IsUUID()
  id: string;

  /** name/phone/email = تم العثور عليه بالبحث، manual = زر "حضر" مباشر */
  @IsIn(['name', 'phone', 'email', 'manual'])
  method: 'name' | 'phone' | 'email' | 'manual';
}

export class ScanDto {
  /** محتوى الباركود = رقم التذكرة مثل BF26-0001 */
  @IsString() @MinLength(3) @MaxLength(40)
  code: string;
}
