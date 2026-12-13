import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CLINIC_MANAGERS } from '../auth/auth.types';
import { Roles } from '../auth/decorators';
import { CreateConsultantDto, UpdateConsultantDto } from './clinics.dto';
import { ConsultantsService } from './consultants.service';

@ApiTags('consultants')
@ApiBearerAuth()
@Roles(...CLINIC_MANAGERS)
@Controller('consultants')
export class ConsultantsController {
  constructor(private readonly consultants: ConsultantsService) {}

  @Get()
  @ApiOperation({ summary: 'قائمة المستشارين (بكامل بيانات التواصل)' })
  list() {
    return this.consultants.list();
  }

  @Post()
  @ApiOperation({ summary: 'إضافة مستشار' })
  create(@Body() dto: CreateConsultantDto) {
    return this.consultants.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'تعديل بيانات المستشار أو صورته (photoUrl من رفع الصور، ونص فارغ لحذفها)' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateConsultantDto) {
    return this.consultants.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'حذف مستشار (يُرفض إن كان مرتبطًا بعيادة)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.consultants.remove(id);
  }
}
