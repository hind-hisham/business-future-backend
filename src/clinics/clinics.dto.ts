import { IsEmail, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CLOUDINARY_URL_RE } from '../common/enums';
import { RULES } from '../common/event-rules';

export class CreateClinicDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @IsString()
  @MinLength(2)
  description: string;

  /** معرّف المستشار المسؤول عن العيادة */
  @IsUUID()
  consultantId: string;

  /** عدد جلسات الاستشارة (كل جلسة مدتها 10 دقائق + 2 انتقال) */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(40)
  sessions?: number;

  /** إيموجي العيادة */
  @IsOptional()
  @IsString()
  @MaxLength(16)
  icon?: string;
}

export class UpdateClinicDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  description?: string;

  @IsOptional()
  @IsUUID()
  consultantId?: string;
}

export class CreateConsultantDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  /** التخصص */
  @IsString()
  @MaxLength(120)
  specialty: string;

  /** السيرة المختصرة */
  @IsString()
  bio: string;

  @IsString()
  @MaxLength(30)
  whatsapp: string;

  @IsEmail()
  email: string;

  /** صورة المستشار: رابط من POST /uploads/consultant-photo (Cloudinary) */
  @IsOptional() @Matches(CLOUDINARY_URL_RE, { message: 'رابط الصورة غير صالح، ارفعها عبر خدمة رفع الصور' }) @MaxLength(500)
  photoUrl?: string;
}

/** تعديل بيانات مستشار (كل الحقول اختيارية) */
export class UpdateConsultantDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120)
  name?: string;

  @IsOptional() @IsString() @MaxLength(120)
  specialty?: string;

  @IsOptional() @IsString()
  bio?: string;

  @IsOptional() @IsString() @MaxLength(30)
  whatsapp?: string;

  @IsOptional() @IsEmail()
  email?: string;

  /** رابط جديد للصورة، أو نص فارغ لحذفها */
  @IsOptional() @MaxLength(500)
  @Matches(/^(https:\/\/res\.cloudinary\.com\/.*)?$/, { message: 'رابط الصورة غير صالح، ارفعها عبر خدمة رفع الصور' })
  photoUrl?: string;
}

export class JoinWaitingDto {
  @IsUUID()
  clinicId: string;

  /** سؤال المنتظر أو مشكلته (إلزامي، 200 حرفًا كحد أقصى) */
  @IsString()
  @MinLength(1)
  @MaxLength(RULES.questionMaxLength)
  question: string;
}

export class AddToQueueDto {
  @IsUUID()
  clinicId: string;

  @IsUUID()
  userId: string;
}
