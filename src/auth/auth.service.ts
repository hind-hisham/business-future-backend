import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { samePhone } from '../common/phone';
import { BoothApplication, StaffUser, Visitor } from '../entities';
import { AuthUser } from './auth.types';
import { StaffLoginDto, VisitorLoginDto } from './auth.dto';

const VISITOR_TOKEN_TTL = '30d';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(StaffUser) private readonly staff: Repository<StaffUser>,
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    @InjectRepository(BoothApplication) private readonly booths: Repository<BoothApplication>,
    private readonly jwt: JwtService,
  ) {}

  /** دخول الموظفين (إدارة / متطوع / مستشار) */
  async staffLogin(dto: StaffLoginDto) {
    const user = await this.staff.findOne({ where: { email: dto.email.toLowerCase().trim() } });
    const valid = user && user.active && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!user || !valid) throw new UnauthorizedException('البريد أو كلمة المرور غير صحيحة');

    const payload: AuthUser = { sub: user.id, kind: 'staff', role: user.role, name: user.name, consultantId: user.consultantId };
    return { accessToken: await this.jwt.signAsync(payload), staff: this.toStaffProfile(user) };
  }

  /** دخول الزائر بالبريد + رقم واتساب (لمن فقد جلسته أو يفتح من جهاز آخر) */
  async visitorLogin(dto: VisitorLoginDto) {
    const visitor = await this.visitors.findOne({ where: { email: dto.email.toLowerCase().trim() } });
    if (!visitor || !samePhone(visitor.phone, dto.phone)) {
      throw new UnauthorizedException('لم نجد تسجيلًا بهذه البيانات');
    }
    return { accessToken: await this.issueVisitorToken(visitor.id), userId: visitor.id };
  }

  /** رمز جلسة للزائر (يُستخدم بعد التسجيل وعند الدخول) */
  issueVisitorToken(visitorId: string): Promise<string> {
    const payload: AuthUser = { sub: visitorId, kind: 'visitor', role: 'visitor' };
    return this.jwt.signAsync(payload, { expiresIn: VISITOR_TOKEN_TTL });
  }

  /** دخول مشارك البوث بالبريد + رقم الجوال المسجَّلين في طلبه */
  async exhibitorLogin(dto: VisitorLoginDto) {
    const booth = await this.booths.findOne({ where: { email: dto.email.toLowerCase().trim() } });
    if (!booth || !samePhone(booth.phone, dto.phone)) throw new UnauthorizedException('لم نجد طلب بوث بهذه البيانات');
    return { accessToken: await this.issueExhibitorToken(booth.id) };
  }

  /** رمز جلسة لمشارك البوث: لا يملك صلاحيات الزائر (الحجز) */
  issueExhibitorToken(boothId: string): Promise<string> {
    const payload: AuthUser = { sub: boothId, kind: 'exhibitor', role: 'exhibitor' };
    return this.jwt.signAsync(payload, { expiresIn: VISITOR_TOKEN_TTL });
  }

  async staffProfile(id: string) {
    const user = await this.staff.findOne({ where: { id } });
    if (!user) throw new UnauthorizedException();
    return this.toStaffProfile(user);
  }

  private toStaffProfile(user: StaffUser) {
    return { id: user.id, name: user.name, email: user.email, role: user.role, consultantId: user.consultantId };
  }
}
