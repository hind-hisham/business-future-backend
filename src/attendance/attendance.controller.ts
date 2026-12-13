import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser, FIELD_STAFF } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { CheckInDto, ScanDto } from './attendance.dto';
import { AttendanceService } from './attendance.service';

@ApiTags('attendance')
@ApiBearerAuth()
@Roles(...FIELD_STAFF)
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get()
  @ApiOperation({ summary: 'جدول الحضور: كل من سُجّل حضوره (زوار وعارضون) مع طريقة التسجيل والوقت' })
  list() {
    return this.attendance.list();
  }

  @Get('search')
  @ApiOperation({
    summary: 'البحث عن زائر أو صاحب بوث بالاسم أو الجوال أو الإيميل أو رقم التذكرة',
    description: 'يُرجع المرشحين مع present (هل سُجّل حضوره). بعد اختيار الشخص استدعِ POST /attendance/check-in.',
  })
  search(@Query('q') q = '') {
    return this.attendance.search(q);
  }

  @Post('check-in')
  @ApiOperation({ summary: 'تسجيل حضور شخص في جدول الحضور (يتجاهل التكرار ويُرجع alreadyPresent)' })
  checkIn(@Body() dto: CheckInDto, @CurrentUser() user: AuthUser) {
    return this.attendance.record(dto.kind, dto.id, dto.method, user.name);
  }

  @Post('scan')
  @ApiOperation({ summary: 'مسح الباركود: يسجّل الحضور برقم التذكرة مباشرة' })
  scan(@Body() dto: ScanDto, @CurrentUser() user: AuthUser) {
    return this.attendance.scan(dto.code, user.name);
  }
}
