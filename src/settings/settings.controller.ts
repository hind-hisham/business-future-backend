import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ADMINS } from '../auth/auth.types';
import { Public, Roles } from '../auth/decorators';
import { UpdateEventSettingsDto } from './settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Public()
  @Get('event')
  @ApiOperation({ summary: 'إعدادات الفعالية العامة: المكان وموعد رسالة التأكيد' })
  getPublic() {
    return this.settings.getPublic();
  }

  @ApiBearerAuth()
  @Roles(...ADMINS)
  @Patch('event')
  @ApiOperation({ summary: 'تعديل المكان وموعد رسالة تأكيد الحضور (إدارة)' })
  update(@Body() dto: UpdateEventSettingsDto) {
    return this.settings.update(dto);
  }
}
