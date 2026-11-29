import { IsIn, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { RULES } from '../common/event-rules';

export class BookSlotDto {
  @IsUUID()
  slotId: string;

  /** سؤال الزائر أو مشكلته (إلزامي، 200 حرفًا كحد أقصى) */
  @IsString()
  @MinLength(1)
  @MaxLength(RULES.questionMaxLength)
  question: string;
}

export class RescheduleDto {
  /** الموعد الجديد (في نفس العيادة) */
  @IsUUID()
  slotId: string;
}

export class MarkAppointmentDto {
  /** attended = حضر الاستشارة، no_show = تغيّب */
  @IsIn(['attended', 'no_show'])
  status: 'attended' | 'no_show';
}
