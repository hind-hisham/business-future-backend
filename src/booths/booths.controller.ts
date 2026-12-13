import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ADMINS, AuthUser, FIELD_STAFF } from '../auth/auth.types';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { SetBoothStatusDto, SubmitBoothDto } from './booths.dto';
import { BoothsService } from './booths.service';

@ApiTags('booths')
@Controller('booths')
export class BoothsController {
  constructor(private readonly booths: BoothsService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @ApiOperation({
    summary: 'تسجيل كمشارك بوث (عام)',
    description:
      'ينشئ طلب البوث + حساب العارض + تذكرته (BX26-xxxx) ويُرجع accessToken. طلب واحد فقط لكل بريد/جوال (409 عند التكرار). مشارك البوث لا يستطيع حجز العيادات.',
  })
  submit(@Body() dto: SubmitBoothDto) {
    return this.booths.submit(dto);
  }

  // ----- مشارك البوث -----

  @ApiBearerAuth()
  @Roles('exhibitor')
  @Get('me')
  @ApiOperation({ summary: 'بروفايل مشارك البوث: تفاصيل طلبه وحالته ورقم بوثه وتذكرته' })
  mine(@CurrentUser() user: AuthUser) {
    return this.booths.mine(user.sub);
  }

  @ApiBearerAuth()
  @Roles('exhibitor')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('me/send-ticket')
  @ApiOperation({ summary: 'إرسال تذكرة العارض إلى بريده' })
  sendTicket(@CurrentUser() user: AuthUser) {
    return this.booths.sendTicket(user.sub);
  }

  // ----- فريق العمل -----

  @ApiBearerAuth()
  @Roles(...ADMINS)
  @Get()
  @ApiOperation({ summary: 'كل طلبات البوثات (الإدارة فقط)' })
  list() {
    return this.booths.list();
  }

  @ApiBearerAuth()
  @Roles(...FIELD_STAFF)
  @Get('check-in-list')
  @ApiOperation({ summary: 'العارضون لشاشة الاستقبال (بيانات مختصرة مع رقم التذكرة)' })
  checkInList() {
    return this.booths.checkInList();
  }

  @ApiBearerAuth()
  @Roles(...FIELD_STAFF)
  @Post(':id/check-in')
  @ApiOperation({ summary: 'تسجيل حضور العارض عند الدخول (مسح التذكرة)' })
  checkIn(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.booths.checkIn(id, user.name);
  }

  @ApiBearerAuth()
  @Roles(...ADMINS)
  @Patch(':id/status')
  @ApiOperation({ summary: 'تغيير حالة الطلب وتخصيص رقم بوث، مع إشعار المتقدم' })
  setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetBoothStatusDto) {
    return this.booths.setStatus(id, dto);
  }
}
