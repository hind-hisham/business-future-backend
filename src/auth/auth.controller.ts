import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthUser } from './auth.types';
import { StaffLoginDto, VisitorLoginDto } from './auth.dto';
import { AuthService } from './auth.service';
import { CurrentUser, Public } from './decorators';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('staff/login')
  @ApiOperation({ summary: 'دخول الموظفين: يُرجع accessToken وبيانات الموظف' })
  staffLogin(@Body() dto: StaffLoginDto) {
    return this.auth.staffLogin(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('visitor/login')
  @ApiOperation({ summary: 'دخول الزائر بالبريد + رقم واتساب: يُرجع accessToken' })
  visitorLogin(@Body() dto: VisitorLoginDto) {
    return this.auth.visitorLogin(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('exhibitor/login')
  @ApiOperation({ summary: 'دخول مشارك البوث بالبريد + رقم الجوال المسجَّلين في طلبه: يُرجع accessToken' })
  exhibitorLogin(@Body() dto: VisitorLoginDto) {
    return this.auth.exhibitorLogin(dto);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'بيانات المستخدم الحالي (موظف: ملفه، زائر أو عارض: معرّفه ودوره)' })
  async me(@CurrentUser() user: AuthUser) {
    if (user.kind !== 'staff') return { id: user.sub, role: user.role };
    return this.auth.staffProfile(user.sub);
  }
}
