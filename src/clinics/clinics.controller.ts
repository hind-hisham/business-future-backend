import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CLINIC_MANAGERS } from '../auth/auth.types';
import { Public, Roles } from '../auth/decorators';
import { CreateClinicDto, UpdateClinicDto } from './clinics.dto';
import { ClinicsService } from './clinics.service';

@ApiTags('clinics')
@Controller('clinics')
export class ClinicsController {
  constructor(private readonly clinics: ClinicsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'كل العيادات مع المستشار والمواعيد (محجوز/متاح) والمقاعد المتبقية وعدد المنتظرين' })
  list() {
    return this.clinics.getViews();
  }

  @ApiBearerAuth()
  @Roles(...CLINIC_MANAGERS)
  @Post()
  @ApiOperation({ summary: 'إنشاء عيادة جديدة مع مواعيدها' })
  create(@Body() dto: CreateClinicDto) {
    return this.clinics.create(dto);
  }

  @ApiBearerAuth()
  @Roles(...CLINIC_MANAGERS)
  @Patch(':id')
  @ApiOperation({ summary: 'تعديل اسم العيادة أو وصفها أو مستشارها' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateClinicDto) {
    return this.clinics.update(id, dto);
  }

  @ApiBearerAuth()
  @Roles(...CLINIC_MANAGERS)
  @Delete(':id')
  @ApiOperation({ summary: 'حذف عيادة مع مواعيدها وحجوزاتها وقائمة انتظارها' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.clinics.remove(id);
  }

  @ApiBearerAuth()
  @Roles(...CLINIC_MANAGERS)
  @Post(':id/toggle-booking')
  @ApiOperation({ summary: 'إيقاف الحجز أو إعادة فتحه. يُرجع الحالة الجديدة bookingOpen' })
  toggleBooking(@Param('id', ParseUUIDPipe) id: string) {
    return this.clinics.toggleBooking(id);
  }

  @ApiBearerAuth()
  @Roles(...CLINIC_MANAGERS)
  @Post('slots/:slotId/toggle')
  @ApiOperation({ summary: 'إغلاق موعد أو فتحه. فتح موعد شاغر يرقّي أول شخص من قائمة الانتظار' })
  toggleSlot(@Param('slotId', ParseUUIDPipe) slotId: string) {
    return this.clinics.toggleSlot(slotId);
  }
}
