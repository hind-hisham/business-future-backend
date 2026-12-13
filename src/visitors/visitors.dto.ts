import { Type } from 'class-transformer';
import { ArrayUnique, Equals, IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { CATEGORIES, Category, GENDERS, Gender, INTERESTS, Interest, LINKEDIN_URL_RE, PROJECT_STAGES, ProjectStage } from '../common/enums';
import { PHONE_9_MESSAGE, PHONE_9_RE } from '../common/phone';

/** تسجيل زائر جديد (نموذج التسجيل في الواجهة) */
export class RegisterVisitorDto {
  @IsString() @MinLength(2) @MaxLength(120)
  name: string;

  /** رقم واتساب: 9 أرقام بالضبط (مثل 551234567) */
  @Matches(PHONE_9_RE, { message: PHONE_9_MESSAGE })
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

  /** هل يريد الظهور في قائمة التشبيك؟ (يتطلب رابط LinkedIn) */
  @IsOptional() @IsBoolean()
  networkingOptIn?: boolean;

  /** رابط LinkedIn، مطلوب عند الموافقة على الظهور في قائمة التشبيك */
  @ValidateIf((o: RegisterVisitorDto) => o.networkingOptIn === true || !!o.linkedinUrl)
  @Matches(LINKEDIN_URL_RE, { message: 'أدخل رابط LinkedIn صحيحًا، مثل https://www.linkedin.com/in/your-name' })
  @MaxLength(255)
  linkedinUrl?: string;
}

/** تعديل إعدادات التشبيك من ملف الزائر */
export class UpdateNetworkingDto {
  @IsBoolean()
  networkingOptIn: boolean;

  @ValidateIf((o: UpdateNetworkingDto) => o.networkingOptIn === true || !!o.linkedinUrl)
  @Matches(LINKEDIN_URL_RE, { message: 'أدخل رابط LinkedIn صحيحًا، مثل https://www.linkedin.com/in/your-name' })
  @MaxLength(255)
  linkedinUrl?: string;
}

export class ConfirmByTokenDto {
  /** الرمز الموجود في رابط رسالة التأكيد */
  @IsString()
  token: string;
}
