import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AuthRole } from '../common/enums';
import { AuthUser } from './auth.types';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/** endpoint مفتوح بدون تسجيل دخول */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * يحدد الأدوار المسموحة. بدونه يكفي أي مستخدم مسجّل دخوله.
 * super_admin مسموح له دائمًا إلا في endpoints الزائر فقط (@Roles('visitor')).
 */
export const Roles = (...roles: AuthRole[]) => SetMetadata(ROLES_KEY, roles);

/** المستخدم الحالي (محتوى الـ JWT) */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});
