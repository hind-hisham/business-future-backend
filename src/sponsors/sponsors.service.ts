import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sponsor } from '../entities';
import { SponsorDto } from './sponsors.dto';

const toView = (s: Sponsor) => ({ id: s.id, name: s.name, tier: s.tier, logo: s.logo ?? undefined, link: s.link ?? undefined });

@Injectable()
export class SponsorsService {
  constructor(@InjectRepository(Sponsor) private readonly sponsors: Repository<Sponsor>) {}

  async list() {
    return (await this.sponsors.find()).map(toView);
  }

  async create(dto: SponsorDto) {
    return toView(await this.sponsors.save(this.sponsors.create({ name: dto.name.trim(), tier: dto.tier, logo: dto.logo || null, link: dto.link || null })));
  }

  async update(id: string, dto: SponsorDto) {
    const sponsor = await this.sponsors.findOne({ where: { id } });
    if (!sponsor) throw new NotFoundException('الراعي غير موجود');
    Object.assign(sponsor, { name: dto.name.trim(), tier: dto.tier, logo: dto.logo || null, link: dto.link || null });
    return toView(await this.sponsors.save(sponsor));
  }

  async remove(id: string) {
    await this.sponsors.delete({ id });
    return { ok: true };
  }
}
