import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ADMINS } from '../auth/auth.types';
import { Roles } from '../auth/decorators';
import { TestNotificationDto } from './notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@Roles(...ADMINS)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('status')
  @ApiOperation({ summary: 'هل مفاتيح الإيميل والواتساب مضافة؟ (live = تعمل، dry-run = وضع التجربة)' })
  status() {
    return this.notifications.status();
  }

  @Get('logs')
  @ApiOperation({ summary: 'آخر الرسائل التي حاولت المنصة إرسالها وحالة كل واحدة' })
  logs(@Query('limit') limit?: string) {
    return this.notifications.recentLogs(limit ? Number(limit) : 50);
  }

  @Post('test')
  @ApiOperation({ summary: 'إرسال رسالة اختبار للتأكد من صحة المفاتيح' })
  test(@Body() dto: TestNotificationDto) {
    return this.notifications.sendTest(dto.channel, dto.to);
  }
}
