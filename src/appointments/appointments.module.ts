import { Module } from '@nestjs/common';
import { ClinicsModule } from '../clinics/clinics.module';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { MonitorService } from './monitor.service';

@Module({
  imports: [ClinicsModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, MonitorService],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
