import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ACTIVE_APPOINTMENT_STATUSES } from '../common/enums';
import { RULES } from '../common/event-rules';
import { generateSlotTimes } from '../common/slots';
import { ClinicView } from '../common/views';
import { Appointment, Clinic, Consultant, Slot, WaitingEntry } from '../entities';
import { CreateClinicDto, UpdateClinicDto } from './clinics.dto';
import { WaitingService } from './waiting.service';

@Injectable()
export class ClinicsService {
  constructor(
    @InjectRepository(Clinic) private readonly clinics: Repository<Clinic>,
    @InjectRepository(Slot) private readonly slots: Repository<Slot>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(WaitingEntry) private readonly waiting: Repository<WaitingEntry>,
    @InjectRepository(Consultant) private readonly consultants: Repository<Consultant>,
    private readonly waitingService: WaitingService,
  ) {}

  // ---------- القراءة ----------

  async getViews(): Promise<ClinicView[]> {
    const clinics = await this.clinics.find({ relations: { consultant: true }, order: { createdAt: 'ASC' } });
    return this.buildViews(clinics);
  }

  /** عيادة واحدة بشكل العرض: المستشار، المواعيد (محجوز/متاح)، المقاعد المتبقية، عدد المنتظرين */
  private async buildViews(clinics: Clinic[]): Promise<ClinicView[]> {
    if (clinics.length === 0) return [];
    const ids = clinics.map((c) => c.id);

    const slots = await this.slots.find({ where: { clinicId: In(ids) }, order: { startTime: 'ASC' } });
    const active = await this.appointments.find({ where: { clinicId: In(ids), status: In(ACTIVE_APPOINTMENT_STATUSES) } });
    const takenSlotIds = new Set(active.map((a) => a.slotId));
    const waitingRows: { clinicId: string; count: string }[] = await this.waiting
      .createQueryBuilder('w')
      .select('w.clinicId', 'clinicId')
      .addSelect('COUNT(*)', 'count')
      .where('w.clinicId IN (:...ids)', { ids })
      .groupBy('w.clinicId')
      .getRawMany();
    const waitingCount = new Map(waitingRows.map((r) => [r.clinicId, Number(r.count)]));

    return clinics.map((c) => {
      const clinicSlots = slots
        .filter((s) => s.clinicId === c.id)
        .map((s) => ({ id: s.id, clinicId: s.clinicId, startTime: s.startTime, status: s.status, taken: takenSlotIds.has(s.id) }));
      const seatsLeft = clinicSlots.filter((s) => s.status === 'open' && !s.taken).length;
      return {
        id: c.id,
        name: c.name,
        icon: c.icon,
        description: c.description,
        topics: c.topics,
        consultantId: c.consultantId,
        bookingOpen: c.bookingOpen,
        // بدون بريد المستشار ورقمه: هذه الاستجابة عامة
        consultant: { id: c.consultant.id, name: c.consultant.name, specialty: c.consultant.specialty, bio: c.consultant.bio, photoUrl: c.consultant.photoUrl },
        slots: clinicSlots,
        totalSeats: clinicSlots.filter((s) => s.status === 'open').length,
        seatsLeft,
        waitingCount: waitingCount.get(c.id) ?? 0,
        isFull: seatsLeft === 0,
      };
    });
  }

  // ---------- الإدارة ----------

  async create(dto: CreateClinicDto) {
    await this.requireConsultant(dto.consultantId);
    const clinic = await this.clinics.save(
      this.clinics.create({
        name: dto.name.trim(),
        description: dto.description.trim(),
        consultantId: dto.consultantId,
        icon: dto.icon || '💡',
        topics: [],
      }),
    );
    const times = generateSlotTimes(dto.sessions ?? RULES.defaultSessionsPerClinic);
    await this.slots.save(times.map((startTime) => this.slots.create({ clinicId: clinic.id, startTime, status: 'open' })));
    return { id: clinic.id };
  }

  async update(id: string, dto: UpdateClinicDto) {
    const clinic = await this.requireClinic(id);
    if (dto.consultantId) await this.requireConsultant(dto.consultantId);
    if (dto.name !== undefined) clinic.name = dto.name.trim();
    if (dto.description !== undefined) clinic.description = dto.description.trim();
    if (dto.consultantId !== undefined) clinic.consultantId = dto.consultantId;
    await this.clinics.save(clinic);
    return { ok: true };
  }

  /** يحذف العيادة وكل مواعيدها وحجوزاتها وقائمة انتظارها (FK cascade) */
  async remove(id: string) {
    await this.requireClinic(id);
    await this.clinics.delete({ id });
    return { ok: true };
  }

  /** إيقاف / إعادة فتح الحجز */
  async toggleBooking(id: string) {
    const clinic = await this.requireClinic(id);
    clinic.bookingOpen = !clinic.bookingOpen;
    await this.clinics.save(clinic);
    return { bookingOpen: clinic.bookingOpen };
  }

  /** إغلاق / فتح موعد. فتح موعد شاغر يرقّي أول شخص من قائمة الانتظار */
  async toggleSlot(slotId: string) {
    const slot = await this.slots.findOne({ where: { id: slotId } });
    if (!slot) throw new NotFoundException('الموعد غير موجود');

    if (slot.status === 'open') {
      const taken = await this.appointments.count({ where: { slotId, status: In(ACTIVE_APPOINTMENT_STATUSES) } });
      if (taken > 0) throw new BadRequestException('الموعد محجوز، انقل الحجز أولًا ثم أغلقه');
      slot.status = 'closed';
      await this.slots.save(slot);
    } else {
      slot.status = 'open';
      await this.slots.save(slot);
      await this.waitingService.promoteIntoSlot(slot.clinicId, slot.id);
    }
    return { status: slot.status };
  }

  // ---------- داخلي ----------

  private async requireClinic(id: string): Promise<Clinic> {
    const clinic = await this.clinics.findOne({ where: { id } });
    if (!clinic) throw new NotFoundException('العيادة غير موجودة');
    return clinic;
  }

  private async requireConsultant(id: string): Promise<void> {
    if ((await this.consultants.count({ where: { id } })) === 0) throw new BadRequestException('المستشار غير موجود');
  }
}
