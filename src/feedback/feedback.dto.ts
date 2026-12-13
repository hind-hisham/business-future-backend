import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class SubmitFeedbackDto {
  /** التقييم العام 1–5 */
  @IsInt() @Min(1) @Max(5)
  overall: number;

  /** تقييم التنظيم 1–5 */
  @IsInt() @Min(1) @Max(5)
  organization: number;

  /** المحتوى: العيادات للزائر، والمعرض/الزيارات للعارض (1–5) */
  @IsInt() @Min(1) @Max(5)
  content: number;

  /** هل توصي بالفعالية لغيرك؟ */
  @IsBoolean()
  wouldRecommend: boolean;

  /** ما الذي أعجبك؟ */
  @IsOptional() @IsString() @MaxLength(1000)
  liked?: string;

  /** ما الذي يمكن تحسينه؟ */
  @IsOptional() @IsString() @MaxLength(1000)
  improve?: string;
}
