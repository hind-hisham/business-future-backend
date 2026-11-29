import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { Ticket } from '../entities';

/** بادئة رقم التذكرة: BF26-0001 للزائر، BX26-0001 لمشارك البوث */
const PREFIX = { visitor: 'BF26', exhibitor: 'BX26' } as const;

/** إصدار التذاكر: يستخدمه تسجيل الزوار وتسجيل البوثات */
@Injectable()
export class TicketsService {
  constructor(@InjectRepository(Ticket) private readonly tickets: Repository<Ticket>) {}

  /** ينشئ تذكرة للزائر (ownerId = معرّف الزائر) أو للعارض (ownerId = معرّف طلب البوث) */
  async issue(kind: 'visitor' | 'exhibitor', ownerId: string): Promise<Ticket> {
    // الرقم مشتق من المعرّف التسلسلي: نحفظ برقم مؤقت ثم نحدّثه
    const ticket = await this.tickets.save(
      this.tickets.create({
        userId: kind === 'visitor' ? ownerId : null,
        boothId: kind === 'exhibitor' ? ownerId : null,
        ticketNumber: `tmp-${randomUUID()}`,
        qrValue: '',
        attendance: 'pending',
      }),
    );
    ticket.ticketNumber = `${PREFIX[kind]}-${String(ticket.id).padStart(4, '0')}`;
    ticket.qrValue = ticket.ticketNumber;
    return this.tickets.save(ticket);
  }
}
