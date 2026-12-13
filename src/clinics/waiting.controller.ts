import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ALL_STAFF, AuthUser, FIELD_STAFF } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { AddToQueueDto, JoinWaitingDto } from './clinics.dto';
import { WaitingService } from './waiting.service';

@ApiTags('waiting-list')
@ApiBearerAuth()
@Controller('waiting')
export class WaitingController {
  constructor(private readonly waiting: WaitingService) {}

  @Roles(...ALL_STAFF)
  @Get()
  @ApiOperation({ summary: 'قوائم الانتظار مع الترتيب والسؤال (المستشار لعياداته فقط)' })
  list(@CurrentUser() user: AuthUser) {
    return this.waiting.allViewsFor(user);
  }

  @Roles('visitor')
  @Post()
  @ApiOperation({ summary: 'انضمام الزائر لقائمة انتظار عيادة ممتلئة (السؤال إلزامي)' })
  join(@CurrentUser() user: AuthUser, @Body() dto: JoinWaitingDto) {
    return this.waiting.join(user.sub, dto);
  }

  @Roles('visitor', ...FIELD_STAFF)
  @Delete(':id')
  @ApiOperation({ summary: 'خروج من قائمة الانتظار (المنتظر نفسه أو الإدارة)' })
  leave(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.waiting.leave(id, user);
  }

  @Roles(...FIELD_STAFF)
  @Post('add-to-queue')
  @ApiOperation({
    summary: 'يوم الفعالية: إضافة منتظر حضر فعلًا في آخر صف العيادة',
    description: 'يُرفض إن لم يكن حضوره مسجّلًا في جدول الحضور، أو تجاوز عيادتين، أو لديه حجز في نفس العيادة أو متعارض في الوقت.',
  })
  async addToQueue(@Body() dto: AddToQueueDto) {
    const name = await this.waiting.addToEndOfQueue(dto.clinicId, dto.userId);
    if (!name) throw new BadRequestException('لا يمكن إضافته: يجب أن يكون حضوره مسجّلًا في جدول الحضور، وألا يتجاوز عيادتين أو يتعارض مع موعد آخر');
    return { name };
  }
}
