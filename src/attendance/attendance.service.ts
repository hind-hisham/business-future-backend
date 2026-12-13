import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AttendanceRecord, BoothApplication, Ticket, Visitor } from '../entities';
import { AttendanceMethod } from '../entities/attendance-record.entity';

export interface AttendanceCandidate {
  kind: 'visitor' | 'exhibitor';
  id: string;
  /** اسم الزائر، أو اسم المشروع للعارض */
  name: string;
  /** اسم صاحب المشروع (للعارض فقط) */
  contactName?: string;
  phone: string;
  email: string;
  ticketNumber: string;
  present: boolean;
  checkedInAt?: string;
}

export interface AttendanceRow extends AttendanceCandidate {
  method: AttendanceMethod;
  checkedInBy?: string;
  checkedInAt: string;
}

const TICKET_RE = /^B[FX]\d{2}-\d+$/i;

/**
 * جدول الحضور: المرجع الوحيد لمن حضر الفعالية.
 * تسجيل الحضور (مسح الباركود أو البحث بالاسم/الجوال/الإيميل) يضيف صفًا هنا،
 * ويحدّث أيضًا حالة الزائر (attended) وتذكرته لتبقى بقية الشاشات متوافقة.
 */
@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(AttendanceRecord) private readonly records: Repository<AttendanceRecord>,
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    @InjectRepository(BoothApplication) private readonly booths: Repository<BoothApplication>,
    @InjectRepository(Ticket) private readonly tickets: Repository<Ticket>,
  ) {}

  // ---------- التسجيل ----------

  /** يسجّل حضور شخص. إن كان مسجّلًا من قبل يُرجع alreadyPresent = true دون تكرار */
  async record(
    kind: 'visitor' | 'exhibitor',
    id: string,
    method: AttendanceMethod,
    by?: string,
  ): Promise<{ person: AttendanceCandidate; alreadyPresent: boolean }> {
    const person = await this.candidateById(kind, id);
    if (person.present) return { person, alreadyPresent: true };

    try {
      await this.records.save(
        this.records.create({
          kind,
          visitorId: kind === 'visitor' ? id : null,
          boothId: kind === 'exhibitor' ? id : null,
          method,
          checkedInBy: by ?? null,
        }),
      );
    } catch (err) {
      // سباق: سُجّل في نفس اللحظة من جهاز آخر
      if ((err as { code?: string }).code !== 'ER_DUP_ENTRY') throw err;
    }
    if (kind === 'visitor') {
      await this.visitors.update({ id }, { status: 'attended' });
      await this.tickets.update({ userId: id }, { attendance: 'attended' });
    } else {
      await this.tickets.update({ boothId: id }, { attendance: 'attended' });
    }
    return { person: await this.candidateById(kind, id), alreadyPresent: false };
  }

  /** مسح باركود: الرمز = رقم التذكرة. يسجّل الحضور مباشرة */
  async scan(code: string, by?: string) {
    const ticket = await this.tickets.findOne({ where: { ticketNumber: code.trim().toUpperCase() } });
    if (!ticket) throw new NotFoundException('التذكرة غير موجودة');
    const kind = ticket.boothId ? 'exhibitor' : 'visitor';
    return this.record(kind, (ticket.boothId ?? ticket.userId) as string, 'qr', by);
  }

  // ---------- البحث (الاسم / الجوال / الإيميل / رقم التذكرة) ----------

  async search(query: string): Promise<AttendanceCandidate[]> {
    const q = query.trim();
    if (q.length < 2) return [];
    const like = `%${q.replace(/[%_]/g, '')}%`;
    const digits = q.replace(/\D/g, '');
    const phoneTail = digits.length >= 7 ? `%${digits.slice(-9)}` : null;

    let visitors: Visitor[];
    let booths: BoothApplication[];
    if (TICKET_RE.test(q)) {
      const tickets = await this.tickets.find({ where: { ticketNumber: q.toUpperCase() }, relations: { user: true, booth: true } });
      visitors = tickets.flatMap((t) => (t.user ? [t.user] : []));
      booths = tickets.flatMap((t) => (t.booth ? [t.booth] : []));
    } else {
      const vq = this.visitors.createQueryBuilder('v').where('v.name LIKE :like OR v.email LIKE :like', { like });
      const bq = this.booths
        .createQueryBuilder('b')
        .where('b.businessName LIKE :like OR b.founderName LIKE :like OR b.email LIKE :like', { like });
      if (phoneTail) {
        vq.orWhere('v.phone LIKE :phone', { phone: phoneTail });
        bq.orWhere('b.phone LIKE :phone', { phone: phoneTail });
      }
      [visitors, booths] = await Promise.all([vq.take(15).getMany(), bq.take(15).getMany()]);
    }

    const tickets = await this.tickets.find({
      where: [{ userId: In(visitors.map((v) => v.id)) }, { boothId: In(booths.map((b) => b.id)) }],
    });
    const ticketOf = (id: string) => tickets.find((t) => t.userId === id || t.boothId === id)?.ticketNumber ?? '';
    const present = await this.presentMap([...visitors.map((v) => v.id), ...booths.map((b) => b.id)]);

    return [
      ...booths.map((b): AttendanceCandidate => ({
        kind: 'exhibitor',
        id: b.id,
        name: b.businessName,
        contactName: b.founderName,
        phone: b.phone,
        email: b.email,
        ticketNumber: ticketOf(b.id),
        present: present.has(b.id),
        checkedInAt: present.get(b.id)?.toISOString(),
      })),
      ...visitors.map((v): AttendanceCandidate => ({
        kind: 'visitor',
        id: v.id,
        name: v.name,
        phone: v.phone,
        email: v.email,
        ticketNumber: ticketOf(v.id),
        present: present.has(v.id),
        checkedInAt: present.get(v.id)?.toISOString(),
      })),
    ].slice(0, 20);
  }

  // ---------- القراءة ----------

  /** جدول الحضور كاملًا (الأحدث أولًا) */
  async list(): Promise<AttendanceRow[]> {
    const rows = await this.records.find({ order: { checkedInAt: 'DESC' } });
    const visitors = await this.visitors.find({ where: { id: In(rows.flatMap((r) => (r.visitorId ? [r.visitorId] : []))) } });
    const booths = await this.booths.find({ where: { id: In(rows.flatMap((r) => (r.boothId ? [r.boothId] : []))) } });
    const tickets = await this.tickets.find();
    const ticketOf = (id: string) => tickets.find((t) => t.userId === id || t.boothId === id)?.ticketNumber ?? '';

    return rows.flatMap((r): AttendanceRow[] => {
      const base = { present: true, method: r.method, checkedInBy: r.checkedInBy ?? undefined, checkedInAt: r.checkedInAt.toISOString() };
      const v = visitors.find((x) => x.id === r.visitorId);
      if (v) return [{ ...base, kind: 'visitor', id: v.id, name: v.name, phone: v.phone, email: v.email, ticketNumber: ticketOf(v.id) }];
      const b = booths.find((x) => x.id === r.boothId);
      if (b) return [{ ...base, kind: 'exhibitor', id: b.id, name: b.businessName, contactName: b.founderName, phone: b.phone, email: b.email, ticketNumber: ticketOf(b.id) }];
      return [];
    });
  }

  /** معرّفات الزوار الحاضرين (تستخدمها شاشة دخول العيادات وقوائم الانتظار) */
  async presentVisitorIds(): Promise<Set<string>> {
    const rows = await this.records.find({ where: { kind: 'visitor' }, select: { visitorId: true } });
    return new Set(rows.flatMap((r) => (r.visitorId ? [r.visitorId] : [])));
  }

  async isPresent(visitorId: string): Promise<boolean> {
    return (await this.records.count({ where: { visitorId } })) > 0;
  }

  async details(visitorId: string): Promise<{ present: boolean; checkedInAt?: string; method?: string }> {
    const r = await this.records.findOne({ where: { visitorId } });
    return r ? { present: true, checkedInAt: r.checkedInAt.toISOString(), method: r.method } : { present: false };
  }

  // ---------- داخلي ----------

  /** معرّف ← وقت الحضور (للحاضرين فقط) */
  private async presentMap(ids: string[]): Promise<Map<string, Date>> {
    if (ids.length === 0) return new Map();
    const rows = await this.records.find({ where: [{ visitorId: In(ids) }, { boothId: In(ids) }] });
    return new Map(rows.map((r): [string, Date] => [(r.visitorId ?? r.boothId) as string, r.checkedInAt]));
  }

  private async candidateById(kind: 'visitor' | 'exhibitor', id: string): Promise<AttendanceCandidate> {
    if (kind === 'visitor') {
      const v = await this.visitors.findOne({ where: { id } });
      if (!v) throw new NotFoundException('الزائر غير موجود');
      const ticket = await this.tickets.findOne({ where: { userId: id } });
      const rec = await this.records.findOne({ where: { visitorId: id } });
      return { kind, id, name: v.name, phone: v.phone, email: v.email, ticketNumber: ticket?.ticketNumber ?? '', present: !!rec, checkedInAt: rec?.checkedInAt.toISOString() };
    }
    const b = await this.booths.findOne({ where: { id } });
    if (!b) throw new NotFoundException('العارض غير موجود');
    const ticket = await this.tickets.findOne({ where: { boothId: id } });
    const rec = await this.records.findOne({ where: { boothId: id } });
    return { kind, id, name: b.businessName, contactName: b.founderName, phone: b.phone, email: b.email, ticketNumber: ticket?.ticketNumber ?? '', present: !!rec, checkedInAt: rec?.checkedInAt.toISOString() };
  }
}
