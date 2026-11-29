import { Type } from 'class-transformer';
import { ArrayUnique, Equals, IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CATEGORIES, Category, GENDERS, Gender, INTERESTS, Interest, PROJECT_STAGES, ProjectStage } from '../common/enums';

/** تسجيل زائر جديد (نموذج التسجيل في الواجهة) */
export class RegisterVisitorDto {
  @IsString() @MinLength(2) @MaxLength(120)
  name: string;

  /** رقم واتساب */
  @IsString() @MinLength(9) @MaxLength(30)
  phone: string;

  @IsEmail() @MaxLength(190)
  email: string;

  @IsString() @MinLength(2) @MaxLength(60)
  city: string;

  @IsIn(GENDERS)
  gender: Gender;

  @IsIn(CATEGORIES)
  category: Category;

  @IsOptional() @IsString() @MaxLength(60)
  sector?: string;

  @IsOptional() @IsIn(PROJECT_STAGES)
  projectStage?: ProjectStage;

  /** ما أكثر ما يهمك أن تخرج به؟ (اختيار متعدد) */
  @IsArray() @ArrayUnique() @IsIn(INTERESTS, { each: true })
  interests: Interest[];

  @IsOptional() @IsString() @MaxLength(60)
  source?: string;

  /** الموافقات الثلاث كلها إلزامية للتسجيل */
  @Equals(true, { message: 'الموافقة على التواصل مطلوبة لإكمال التسجيل' })
  contactConsent: boolean;

  @Equals(true, { message: 'الموافقة على التصوير والتوثيق مطلوبة لإكمال التسجيل' })
  photoConsent: boolean;

  @Equals(true, { message: 'الموافقة على استلام الاستبيان مطلوبة لإكمال التسجيل' })
  surveyConsent: boolean;

  /** "هل تؤكد حضورك؟" نعم = حالة مؤكِّد مباشرة */
  @IsBoolean()
  confirmAttendance: boolean;
}

export class ConfirmByTokenDto {
  /** الرمز الموجود في رابط رسالة التأكيد */
  @IsString()
  token: string;
}
