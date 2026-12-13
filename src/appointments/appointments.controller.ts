import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ADMINS, ALL_STAFF, AuthUser, FIELD_STAFF } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { BookSlotDto, MarkAppointmentDto, RescheduleDto } from './appointments.dto';
import { AppointmentsService } from './appointments.service';
import { MonitorService } from './monitor.service';

@ApiTags('appointments')
@ApiBearerAuth()
@Controller()
export class AppointmentsController {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly monitor: MonitorService,
  ) {}

  @Roles(...ALL_STAFF)
  @Get('appointments')
  @ApiOperation({ summary: 'كل الحجوزات (المستشار يرى حجوزات عياداته فقط)' })
  list(@CurrentUser() user: AuthUser) {
    return this.appointments.list(user);
  }

  @Roles(...ALL_STAFF)
  @Get('appointments/:id/details')
  @ApiOperation({ summary: 'تفاصيل حجز: بيانات الحجز والزائر والتذكرة والحضور وبقية حجوزاته (المستشار لعياداته فقط)' })
  details(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.appointments.details(id, user);
  }

  @Roles('visitor')
  @Post('appointments')
  @ApiOperation({
    summary: 'حجز موعد في عيادة',
    description: 'حد أقصى عيادتان، لا تكرار لنفس العيادة، ولا تعارض في الوقت مع حجز آخر، السؤال إلزامي (200 حرف). الموعد المغلق أو المحجوز يُرفض.',
  })
  book(@CurrentUser() user: AuthUser, @Body() dto: BookSlotDto) {
    return this.appointments.book(user.sub, dto);
  }

  @Roles('visitor', ...FIELD_STAFF)
  @Post('appointments/:id/cancel')
  @ApiOperation({ summary: 'إلغاء حجز. يرقّي أول منتظر إلى الموعد الشاغر ويُرجع اسمه في promoted' })
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.appointments.cancel(id, user);
  }

  @Roles('visitor', ...FIELD_STAFF)
  @Post('appointments/:id/reschedule')
  @ApiOperation({
    summary: 'نقل الحجز إلى موعد آخر',
    description: 'الزائر: في نفس العيادة فقط. الموظفون (ومنهم المتطوعون): إلى أي عيادة لتعيين حجز الزائر. يُرفض عند تعارض الوقت.',
  })
  reschedule(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RescheduleDto, @CurrentUser() user: AuthUser) {
    return this.appointments.reschedule(id, dto.slotId, user);
  }

  @Roles(...FIELD_STAFF)
  @Post('appointments/:id/mark')
  @ApiOperation({
    summary: 'تسجيل حضور الاستشارة (attended) أو الغياب (no_show)',
    description: 'عند no_show يُضاف أول منتظر حضر الفعالية في آخر صف العيادة، ويُرجع promoted باسمه. waitingNotArrived = منتظرون لم يحضروا بعد.',
  })
  mark(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MarkAppointmentDto) {
    return this.appointments.mark(id, dto.status);
  }

  @Roles(...ADMINS)
  @Post('appointments/auto-cancel')
  @ApiOperation({ summary: 'إلغاء حجوزات من لم يؤكد حضوره وترقية المنتظرين (يدوي، ويعمل تلقائيًا من المجدول)' })
  autoCancel() {
    return this.appointments.autoCancelUnconfirmed();
  }

  @Roles(...ALL_STAFF)
  @Get('monitor/queues')
  @ApiOperation({ summary: 'شاشة دخول العيادات: الحاضرون من المحجوزين (حسب جدول الحضور) والتالي وقائمة الانتظار (المستشار لعياداته فقط)' })
  queues(@CurrentUser() user: AuthUser) {
    return this.monitor.queues(user);
  }
}
