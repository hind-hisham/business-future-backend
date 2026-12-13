import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppointmentsModule } from './appointments/appointments.module';
import { AttendanceModule } from './attendance/attendance.module';
import { AuthGuard } from './auth/auth.guard';
import { AuthModule } from './auth/auth.module';
import { BoothsModule } from './booths/booths.module';
import { ClinicsModule } from './clinics/clinics.module';
import { DatabaseModule } from './database/database.module';
import { FeedbackModule } from './feedback/feedback.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { SettingsModule } from './settings/settings.module';
import { SponsorsModule } from './sponsors/sponsors.module';
import { StatsModule } from './stats/stats.module';
import { TicketsModule } from './tickets/tickets.module';
import { UploadsModule } from './uploads/uploads.module';
import { VisitorsModule } from './visitors/visitors.module';

/**
 * لإضافة ميزة جديدة: أنشئ مجلدًا بوحدة (module/controller/service) ثم أضفها هنا.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    DatabaseModule,
    SettingsModule,
    NotificationsModule,
    AuthModule,
    ClinicsModule,
    AppointmentsModule,
    VisitorsModule,
    BoothsModule,
    SponsorsModule,
    StatsModule,
    SchedulerModule,
    TicketsModule,
    UploadsModule,
    AttendanceModule,
    FeedbackModule,
  ],
  providers: [
    // الترتيب مهم: تحديد المعدل أولًا ثم المصادقة والأدوار
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
