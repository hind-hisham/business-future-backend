import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ADMINS } from '../auth/auth.types';
import { Public, Roles } from '../auth/decorators';
import { SponsorDto } from './sponsors.dto';
import { SponsorsService } from './sponsors.service';

@ApiTags('sponsors')
@Controller('sponsors')
export class SponsorsController {
  constructor(private readonly sponsors: SponsorsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'الرعاة (عام) لعرضهم في الموقع' })
  list() {
    return this.sponsors.list();
  }

  @ApiBearerAuth()
  @Roles(...ADMINS)
  @Post()
  @ApiOperation({ summary: 'إضافة راعٍ' })
  create(@Body() dto: SponsorDto) {
    return this.sponsors.create(dto);
  }

  @ApiBearerAuth()
  @Roles(...ADMINS)
  @Put(':id')
  @ApiOperation({ summary: 'تعديل راعٍ (الاسم/الشعار/الرابط/الفئة)' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SponsorDto) {
    return this.sponsors.update(id, dto);
  }

  @ApiBearerAuth()
  @Roles(...ADMINS)
  @Delete(':id')
  @ApiOperation({ summary: 'حذف راعٍ' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.sponsors.remove(id);
  }
}
