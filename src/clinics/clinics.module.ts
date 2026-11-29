import { Module } from '@nestjs/common';
import { ClinicsController } from './clinics.controller';
import { ClinicsService } from './clinics.service';
import { ConsultantsController } from './consultants.controller';
import { ConsultantsService } from './consultants.service';
import { WaitingController } from './waiting.controller';
import { WaitingService } from './waiting.service';

@Module({
  controllers: [ClinicsController, ConsultantsController, WaitingController],
  providers: [ClinicsService, ConsultantsService, WaitingService],
  exports: [ClinicsService, WaitingService],
})
export class ClinicsModule {}
