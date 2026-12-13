import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, FIELD_STAFF } from '../auth/auth.types';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { ConfirmByTokenDto, RegisterVisitorDto, UpdateNetworkingDto } from './visitors.dto';
import { VisitorsService } from './visitors.service';

@ApiTags('visitors')
@Controller('visitors')
export class VisitorsController {
  constructor(private readonly visitors: VisitorsService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @ApiOperation({
    summary: 'تسجيل زائر جديد',
    description: 'ينشئ الزائر وتذكرته ويُرجع accessToken لجلسته. يرسل رسالة التأكيد على الإيميل والواتساب (أو يسجّلها skipped بدون مفاتيح).',
  })
  register(@Body() dto: RegisterVisitorDto) {
    return this.visitors.register(dto);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('confirm')
  @ApiOperation({ summary: 'تأكيد الحضور من رابط الرسالة (بدون تسجيل دخول)' })
  confirm(@Body() dto: ConfirmByTokenDto) {
    return this.visitors.confirmByToken(dto.token);
  }

  @ApiBearerAuth()
  @Roles('visitor')
  @Get('me')
  @ApiOperation({ summary: 'بيانات الزائر: الملف والتذكرة والحجوزات وقوائم الانتظار' })
  me(@CurrentUser() user: AuthUser) {
    return this.visitors.myData(user.sub);
  }

  @ApiBearerAuth()
  @Roles('visitor')
  @Post('me/confirm-attendance')
  @ApiOperation({ summary: 'زر "أؤكد حضوري"' })
  confirmAttendance(@CurrentUser() user: AuthUser) {
    return this.visitors.confirmAttendance(user.sub);
  }

  @ApiBearerAuth()
  @Roles('visitor')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('me/send-ticket')
  @ApiOperation({ summary: 'إرسال التذكرة إلى بريد الزائر' })
  sendTicket(@CurrentUser() user: AuthUser) {
    return this.visitors.sendTicket(user.sub);
  }

  @ApiBearerAuth()
  @Roles('visitor')
  @Patch('me/networking')
  @ApiOperation({ summary: 'تعديل الظهور في قائمة التشبيك ورابط LinkedIn' })
  updateNetworking(@CurrentUser() user: AuthUser, @Body() dto: UpdateNetworkingDto) {
    return this.visitors.updateNetworking(user.sub, dto);
  }

  @ApiBearerAuth()
  @Get('network')
  @ApiOperation({
    summary: 'قائمة التشبيك: من وافقوا على الظهور مع روابط LinkedIn',
    description: 'متاحة لأي مستخدم مسجّل دخوله (زائر أو عارض أو موظف). لا تظهر لغير المسجلين حمايةً للخصوصية.',
  })
  network() {
    return this.visitors.network();
  }

  @ApiBearerAuth()
  @Roles(...FIELD_STAFF)
  @Get()
  @ApiOperation({ summary: 'كل الحاضرين المسجلين مع التذاكر والحجوزات (فريق العمل الميداني والإدارة)' })
  list() {
    return this.visitors.attendees();
  }

  @ApiBearerAuth()
  @Roles(...FIELD_STAFF)
  @Get('by-ticket/:ticketNumber')
  @ApiOperation({ summary: 'جلب الزائر برقم التذكرة (محتوى الـ QR)' })
  byTicket(@Param('ticketNumber') ticketNumber: string) {
    return this.visitors.findByTicket(ticketNumber);
  }

  @ApiBearerAuth()
  @Roles(...FIELD_STAFF)
  @Post(':id/check-in')
  @ApiOperation({ summary: 'تسجيل حضور الزائر عند الدخول (مسح التذكرة)' })
  checkIn(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.visitors.checkIn(id, user.name);
  }
}
