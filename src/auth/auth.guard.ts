import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthRole } from '../common/enums';
import { AuthUser } from './auth.types';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';

/**
 * حارس عام يُطبَّق على كل الـ endpoints:
 * 1) إن كان @Public() يمر.  2) يتحقق من Bearer token.  3) يتحقق من الدور إن وُجد @Roles().
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const request = context.switchToHttp().getRequest();
    const header: string = request.headers['authorization'] ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new UnauthorizedException('يلزم تسجيل الدخول');

    let payload: AuthUser & { purpose?: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('انتهت الجلسة أو الرمز غير صالح');
    }
    // رموز الاستخدام الواحد (مثل رابط تأكيد الحضور) ليست رموز جلسة
    if (payload.purpose) throw new UnauthorizedException('رمز غير صالح لهذه العملية');
    request.user = payload;

    const roles = this.reflector.getAllAndOverride<AuthRole[]>(ROLES_KEY, targets);
    if (!roles || roles.length === 0) return true;

    const visitorOnly = roles.length === 1 && roles[0] === 'visitor';
    if (payload.role === 'super_admin' && !visitorOnly) return true;
    if (!roles.includes(payload.role)) throw new ForbiddenException('لا تملك صلاحية هذه العملية');
    return true;
  }
}
