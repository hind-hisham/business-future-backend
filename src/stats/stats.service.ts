import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ACTIVE_APPOINTMENT_STATUSES, CATEGORIES } from '../common/enums';
import { StatsView } from '../common/views';
import { ClinicsService } from '../clinics/clinics.service';
import { Appointment, BoothApplication, Visitor, WaitingEntry } from '../entities';

@Injectable()
export class StatsService {
  constructor(
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(WaitingEntry) private readonly waiting: Repository<WaitingEntry>,
    @InjectRepository(BoothApplication) private readonly booths: Repository<BoothApplication>,
    private readonly clinicsService: ClinicsService,
  ) {}

  async get(): Promise<StatsView> {
    const registered = await this.visitors.count();
    const confirmed = await this.visitors
      .createQueryBuilder('v')
      .where("v.status <> 'registered'")
      .getCount();
    const clinics = await this.clinicsService.getViews();

    const byCategoryRows: { category: string; count: string }[] = await this.visitors
      .createQueryBuilder('v')
      .select('v.category', 'category')
      .addSelect('COUNT(*)', 'count')
      .groupBy('v.category')
      .getRawMany();

    return {
      registered,
      confirmed,
      attended: await this.visitors.count({ where: { status: 'attended' } }),
      appointments: await this.appointments.count({ where: { status: In(ACTIVE_APPOINTMENT_STATUSES) } }),
      waiting: await this.waiting.count(),
      boothRequests: await this.booths.count(),
      boothsAccepted: await this.booths.count({ where: { status: In(['accepted', 'assigned']) } }),
      clinics: clinics.length,
      expectedAttendanceRate: registered ? Math.round((confirmed / registered) * 100) : 0,
      noShows: await this.appointments.count({ where: { status: 'no_show' } }),
      byClinic: clinics.map((c) => ({
        id: c.id,
        name: c.name,
        icon: c.icon,
        total: c.totalSeats,
        booked: c.totalSeats - c.seatsLeft,
        waiting: c.waitingCount,
      })),
      byCategory: CATEGORIES.map((category) => ({
        category,
        count: Number(byCategoryRows.find((r) => r.category === category)?.count ?? 0),
      })),
    };
  }
}
