import { Module } from '@nestjs/common';
import { ClinicsModule } from '../clinics/clinics.module';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';

@Module({ imports: [ClinicsModule], controllers: [StatsController], providers: [StatsService] })
export class StatsModule {}
