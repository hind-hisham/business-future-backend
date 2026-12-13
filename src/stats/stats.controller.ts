import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FIELD_STAFF } from '../auth/auth.types';
import { Roles } from '../auth/decorators';
import { StatsService } from './stats.service';

@ApiTags('stats')
@ApiBearerAuth()
@Roles(...FIELD_STAFF) // المستشار لا يرى لوحة التحكم العامة
@Controller('stats')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get()
  @ApiOperation({ summary: 'إحصائيات لوحة التحكم: التسجيل والتأكيد والحضور والحجوزات والعيادات والفئات' })
  get() {
    return this.stats.get();
  }
}
