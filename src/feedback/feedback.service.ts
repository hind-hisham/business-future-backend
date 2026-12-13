import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../auth/auth.types';
import { FEEDBACK_OPENS_AT } from '../common/event-rules';
import { BoothApplication, Feedback, Visitor } from '../entities';
import { SubmitFeedbackDto } from './feedback.dto';

const avg = (nums: number[]) => (nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : 0);

/**
 * تقييم ما بعد الفعالية (للزائر وصاحب البوث).
 * لا يُفتح قبل يوم الفعالية: الموعد من FEEDBACK_OPENS_AT في .env أو من common/event-rules.ts.
 */
@Injectable()
export class FeedbackService {
  constructor(
    @InjectRepository(Feedback) private readonly feedback: Repository<Feedback>,
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    @InjectRepository(BoothApplication) private readonly booths: Repository<BoothApplication>,
    private readonly config: ConfigService,
  ) {}

  private get opensAt(): Date {
    return new Date(this.config.get<string>('FEEDBACK_OPENS_AT') || FEEDBACK_OPENS_AT);
  }

  private where(user: AuthUser) {
    return user.kind === 'exhibitor' ? { boothId: user.sub } : { visitorId: user.sub };
  }

  /** هل النموذج مفتوح الآن؟ وهل قدّم هذا المستخدم تقييمه؟ */
  async status(user: AuthUser) {
    return {
      kind: user.kind === 'exhibitor' ? ('exhibitor' as const) : ('visitor' as const),
      open: Date.now() >= this.opensAt.getTime(),
      opensAt: this.opensAt.toISOString(),
      submitted: (await this.feedback.count({ where: this.where(user) })) > 0,
    };
  }

  async submit(user: AuthUser, dto: SubmitFeedbackDto) {
    const status = await this.status(user);
    if (!status.open) throw new BadRequestException('نموذج التقييم يُفتح في يوم الفعالية');
    if (status.submitted) throw new ConflictException('شكرًا لك، لقد قدّمت تقييمك مسبقًا');

    await this.feedback.save(
      this.feedback.create({
        kind: status.kind,
        visitorId: status.kind === 'visitor' ? user.sub : null,
        boothId: status.kind === 'exhibitor' ? user.sub : null,
        overall: dto.overall,
        organization: dto.organization,
        content: dto.content,
        wouldRecommend: dto.wouldRecommend,
        liked: dto.liked?.trim() || null,
        improve: dto.improve?.trim() || null,
      }),
    );
    return { ok: true };
  }

  /** للإدارة: كل التقييمات مع ملخص المتوسطات */
  async list() {
    const rows = await this.feedback.find({ order: { createdAt: 'DESC' } });
    const visitors = new Map((await this.visitors.find()).map((v) => [v.id, v.name]));
    const booths = new Map((await this.booths.find()).map((b) => [b.id, b.businessName]));

    const summaryOf = (items: Feedback[]) => ({
      count: items.length,
      overall: avg(items.map((f) => f.overall)),
      organization: avg(items.map((f) => f.organization)),
      content: avg(items.map((f) => f.content)),
      recommendRate: items.length ? Math.round((items.filter((f) => f.wouldRecommend).length / items.length) * 100) : 0,
    });

    return {
      summary: {
        all: summaryOf(rows),
        visitors: summaryOf(rows.filter((f) => f.kind === 'visitor')),
        exhibitors: summaryOf(rows.filter((f) => f.kind === 'exhibitor')),
      },
      items: rows.map((f) => ({
        id: f.id,
        kind: f.kind,
        name: (f.visitorId ? visitors.get(f.visitorId) : f.boothId ? booths.get(f.boothId) : undefined) ?? '—',
        overall: f.overall,
        organization: f.organization,
        content: f.content,
        wouldRecommend: f.wouldRecommend,
        liked: f.liked ?? undefined,
        improve: f.improve ?? undefined,
        createdAt: f.createdAt.toISOString(),
      })),
    };
  }
}
