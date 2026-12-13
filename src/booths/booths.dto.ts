import { Type } from 'class-transformer';
import {
  ArrayContains, ArrayMaxSize, IsArray, IsEmail, IsIn, IsInt, IsObject, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength,
} from 'class-validator';
import { PHONE_9_MESSAGE, PHONE_9_RE } from '../common/phone';
import { BOOTH_CONSENT_KEYS, BOOTH_STATUSES, BOOTH_TYPES, BoothStatus, BoothType, CLOUDINARY_URL_RE, COMPANY_SIZES, CompanySize } from '../common/enums';

/** طلب بوث (مسار مستقل عن الزوار) */
export class SubmitBoothDto {
  /** company = شركة/مشروع، family = أسرة منتجة */
  @IsIn(BOOTH_TYPES) type: BoothType;
  @IsString() @MinLength(2) @MaxLength(150) businessName: string;
  @IsString() @MinLength(2) @MaxLength(120) founderName: string;
  /** 9 أرقام بالضبط (مثل 551234567) */
  @Matches(PHONE_9_RE, { message: PHONE_9_MESSAGE }) phone: string;
  @IsEmail() @MaxLength(190) email: string;
  @IsString() @MaxLength(60) sector: string;
  @IsString() @MaxLength(60) city: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(12) foundedMonth: number;
  @Type(() => Number) @IsInt() @Min(1990) @Max(2100) foundedYear: number;
  @IsIn(COMPANY_SIZES) size: CompanySize;
  @IsString() @MinLength(5) @MaxLength(2000) description: string;
  /** ماذا ستعرضون على البوث؟ */
  @IsString() @MinLength(2) @MaxLength(2000) displayPlan: string;
  @IsObject() links: { instagram?: string; x?: string; linkedin?: string; website?: string };
  /** روابط الصور المرفوعة عبر POST /uploads/booth-image (Cloudinary) */
  @IsArray() @ArrayMaxSize(10) @Matches(CLOUDINARY_URL_RE, { each: true, message: 'رابط الصورة غير صالح، ارفعها عبر خدمة رفع الصور' }) files: string[];
  @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) needs: string[];
  /** كل الموافقات إلزامية: commitment, brand_use, photo, contact */
  @IsArray() @ArrayContains([...BOOTH_CONSENT_KEYS], { message: 'يجب الموافقة على جميع البنود لإرسال الطلب' }) consents: string[];
}

export class SetBoothStatusDto {
  @IsIn(BOOTH_STATUSES) status: BoothStatus;

  /** رقم البوث (عند حالة assigned) */
  @IsOptional() @IsString() @MaxLength(20)
  boothNumber?: string;

  /** المعلومات الإضافية المطلوبة من المتقدم. إلزامية عند حالة needs_info وتُرسل له ويراها في بروفايله */
  @IsOptional() @IsString() @MaxLength(1000)
  note?: string;
}
