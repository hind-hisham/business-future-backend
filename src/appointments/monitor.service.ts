import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClinicQueueView } from '../common/views';
import { WaitingService } from '../clinics/waiting.service';
import { Appointment, Clinic } from '../entities';
import { AppointmentsService } from './appointments.service';

/** شاشة متابعة العيادات: من الآن ومن التالي لكل عيادة + قائمة الانتظار ومن وصل منهم */
@Injectable()
export class MonitorService {
  constructor(
    @InjectRepository(Clinic) private readonly clinics: Repository<Clinic>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    private readonly appointmentsService: AppointmentsService,
    private readonly waiting: WaitingService,
  ) {}

  async queues(): Promise<ClinicQueueView[]> {
    const clinics = await this.clinics.find({ relations: { consultant: true }, order: { createdAt: 'ASC' } });
    const appts = (await this.appointments.find({ relations: { user: true, clinic: { consultant: true }, slot: true } }))
      .map((a) => this.appointmentsService.toView(a))
      .sort((a, b) => a.time.localeCompare(b.time));
    const waiting = await this.waiting.allViews();

    return clinics.map((c) => {
      const all = appts.filter((a) => a.clinicId === c.id);
      const pending = all.filter((a) => a.status === 'booked');
      const clinicWaiting = waiting.filter((w) => w.clinicId === c.id);
      return {
        clinicId: c.id,
        clinicName: c.name,
        icon: c.icon,
        consultantName: c.consultant?.name ?? '—',
        current: pending[0],
        next: pending[1],
        remaining: pending.length,
        waitingCount: clinicWaiting.length,
        waiting: clinicWaiting.map((w) => ({
          id: w.id,
          userId: w.userId,
          name: w.userName,
          question: w.question,
          arrived: w.userStatus === 'attended', // حضر ومُسحت تذكرته
        })),
        attended: all.filter((a) => a.status === 'attended').length,
        noShow: all.filter((a) => a.status === 'no_show').length,
      };
    });
  }
}
