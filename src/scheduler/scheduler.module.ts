import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module';
import { ConfirmationController } from './confirmation.controller';
import { ConfirmationService } from './confirmation.service';

@Module({
  imports: [AppointmentsModule],
  controllers: [ConfirmationController],
  providers: [ConfirmationService],
})
export class SchedulerModule {}
