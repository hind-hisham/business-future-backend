import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AttendanceService } from '../attendance/attendance.service';
import { AuthUser } from '../auth/auth.types';
import { ClinicQueueView, QueueEntryView } from '../common/views';
import { WaitingService } from '../clinics/waiting.service';
import { Appointment, Clinic } from '../entities';
import { AppointmentsService } from './appointments.service';

/**
 * شاشة دخول العيادات (يوم الفعالية).
 * تعتمد على جدول الحضور: من حضر فعلًا من المحجوزين ومن المنتظرين.
 *  - queue: كل الحجوزات المتبقية مع علامة arrived.
 *  - current/next: أول حاضرَين فقط (من لم يحضر لا يُستدعى).
 */
@Injectable()
export class MonitorService {
  constructor(
    @InjectRepository(Clinic) private readonly clinics: Repository<Clinic>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    private readonly appointmentsService: AppointmentsService,
    private readonly waiting: WaitingService,
    private readonly attendance: AttendanceService,
  ) {}

  async queues(user?: AuthUser): Promise<ClinicQueueView[]> {
    let clinics = await this.clinics.find({ relations: { consultant: true }, order: { createdAt: 'ASC' } });
    // المستشار يرى عياداته فقط
    if (user?.role === 'consultant') clinics = clinics.filter((c) => c.consultantId === user.consultantId);

    const present = await this.attendance.presentVisitorIds();
    const appts = (await this.appointments.find({ relations: { user: true, clinic: { consultant: true }, slot: true } }))
      .map((a) => this.appointmentsService.toView(a))
      .sort((a, b) => a.time.localeCompare(b.time));
    const waiting = await this.waiting.allViews();

    return clinics.map((c) => {
      const all = appts.filter((a) => a.clinicId === c.id);
      const queue: QueueEntryView[] = all.filter((a) => a.status === 'booked').map((a) => ({ ...a, arrived: present.has(a.userId) }));
      const arrivedQueue = queue.filter((a) => a.arrived);
      const clinicWaiting = waiting.filter((w) => w.clinicId === c.id);
      return {
        clinicId: c.id,
        clinicName: c.name,
        icon: c.icon,
        consultantName: c.consultant?.name ?? '—',
        current: arrivedQueue[0],
        next: arrivedQueue[1],
        queue,
        present: arrivedQueue.length,
        absent: queue.length - arrivedQueue.length,
        remaining: queue.length,
        waitingCount: clinicWaiting.length,
        waiting: clinicWaiting.map((w) => ({
          id: w.id,
          userId: w.userId,
          name: w.userName,
          question: w.question,
          arrived: present.has(w.userId), // مسجّل في جدول الحضور
        })),
        attended: all.filter((a) => a.status === 'attended').length,
        noShow: all.filter((a) => a.status === 'no_show').length,
      };
    });
  }
}
