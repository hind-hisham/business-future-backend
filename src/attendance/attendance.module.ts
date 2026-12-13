import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';

/** جدول الحضور: لا يعتمد على أي وحدة أخرى، فتستورده الوحدات الأخرى بأمان (بدون دوران) */
@Module({ controllers: [AttendanceController], providers: [AttendanceService], exports: [AttendanceService] })
export class AttendanceModule {}
