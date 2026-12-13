import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ADMINS, AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { SubmitFeedbackDto } from './feedback.dto';
import { FeedbackService } from './feedback.service';

@ApiTags('feedback')
@ApiBearerAuth()
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Roles('visitor', 'exhibitor')
  @Get('status')
  @ApiOperation({ summary: 'هل نموذج التقييم مفتوح (من يوم الفعالية)؟ وهل قدّم المستخدم تقييمه؟' })
  status(@CurrentUser() user: AuthUser) {
    return this.feedback.status(user);
  }

  @Roles('visitor', 'exhibitor')
  @Post()
  @ApiOperation({ summary: 'إرسال التقييم (زائر أو صاحب بوث). يُرفض قبل يوم الفعالية، وتقييم واحد لكل شخص' })
  submit(@CurrentUser() user: AuthUser, @Body() dto: SubmitFeedbackDto) {
    return this.feedback.submit(user, dto);
  }

  @Roles(...ADMINS)
  @Get()
  @ApiOperation({ summary: 'كل التقييمات مع ملخص المتوسطات (الإدارة)' })
  list() {
    return this.feedback.list();
  }
}
