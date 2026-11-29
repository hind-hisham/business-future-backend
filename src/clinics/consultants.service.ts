import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clinic, Consultant } from '../entities';
import { CreateConsultantDto } from './clinics.dto';

@Injectable()
export class ConsultantsService {
  constructor(
    @InjectRepository(Consultant) private readonly consultants: Repository<Consultant>,
    @InjectRepository(Clinic) private readonly clinics: Repository<Clinic>,
  ) {}

  list() {
    return this.consultants.find({ order: { name: 'ASC' } });
  }

  create(dto: CreateConsultantDto) {
    return this.consultants.save(this.consultants.create({ ...dto, name: dto.name.trim() }));
  }

  async remove(id: string) {
    if ((await this.consultants.count({ where: { id } })) === 0) throw new NotFoundException('المستشار غير موجود');
    if ((await this.clinics.count({ where: { consultantId: id } })) > 0) {
      throw new ConflictException('لا يمكن حذف مستشار مرتبط بعيادة. غيّر مستشار العيادة أولًا');
    }
    await this.consultants.delete({ id });
    return { ok: true };
  }
}
