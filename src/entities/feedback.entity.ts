import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** تقييم ما بعد الفعالية: من زائر أو صاحب بوث (تقييم واحد لكل شخص) */
@Entity('feedback')
export class Feedback {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 10 })
  kind: 'visitor' | 'exhibitor';

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 36, nullable: true })
  visitorId: string | null;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 36, nullable: true })
  boothId: string | null;

  /** التقييم العام 1–5 */
  @Column({ type: 'tinyint' })
  overall: number;

  /** التنظيم 1–5 */
  @Column({ type: 'tinyint' })
  organization: number;

  /** المحتوى: العيادات للزائر، والمعرض/الزيارات للعارض (1–5) */
  @Column({ type: 'tinyint' })
  content: number;

  @Column({ default: false })
  wouldRecommend: boolean;

  @Column({ type: 'text', nullable: true })
  liked: string | null;

  @Column({ type: 'text', nullable: true })
  improve: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
