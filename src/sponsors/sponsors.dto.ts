import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { CLOUDINARY_URL_RE, SPONSOR_TIERS, SponsorTier } from '../common/enums';

export class SponsorDto {
  @IsString() @MinLength(1) @MaxLength(150) name: string;
  @IsIn(SPONSOR_TIERS) tier: SponsorTier;

  /** رابط الشعار بعد رفعه عبر POST /uploads/sponsor-logo (Cloudinary) */
  @IsOptional() @Matches(CLOUDINARY_URL_RE, { message: 'رابط الشعار غير صالح، ارفعه عبر خدمة رفع الصور' }) logo?: string;

  @IsOptional() @IsString() @MaxLength(300) link?: string;
}
