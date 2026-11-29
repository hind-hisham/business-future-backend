import { IsEmail, IsString, MinLength } from 'class-validator';

export class StaffLoginDto {
  /** بريد الموظف */
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;
}

/** دخول زائر أو مشارك بوث: نفس الحقول */
export class VisitorLoginDto {
  /** البريد الذي سجّل به الزائر */
  @IsEmail()
  email: string;

  /** رقم واتساب الذي سجّل به الزائر */
  @IsString()
  @MinLength(9)
  phone: string;
}
