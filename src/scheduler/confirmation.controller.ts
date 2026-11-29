import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ADMINS } from '../auth/auth.types';
import { Roles } from '../auth/decorators';
import { ConfirmationService } from './confirmation.service';

@ApiTags('confirmation')
@ApiBearerAuth()
@Roles(...ADMINS)
@Controller('confirmation')
export class ConfirmationController {
  constructor(private readonly confirmation: ConfirmationService) {}

  @Get('status')
  @ApiOperation({ summary: 'حالة رسالة تأكيد الحضور: الموعد، هل أُرسلت، هل نُفّذ الإلغاء، وعدد من لم يؤكد' })
  status() {
    return this.confirmation.status();
  }

  @Post('send-requests')
  @ApiOperation({ summary: 'إرسال رسالة تأكيد الحضور الآن لكل من لم يؤكد (بدون انتظار الموعد المجدول)' })
  async send() {
    return { sent: await this.confirmation.sendRequests() };
  }
}
