import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { Category, Gender, Interest, ProjectStage, UserStatus } from '../common/enums';

/** الزائر: يسجّل في الفعالية ويحجز حتى عيادتين */
@Entity('visitors')
export class Visitor {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  /** رقم واتساب */
  @Column({ length: 30 })
  phone: string;

  @Index({ unique: true })
  @Column({ length: 190 })
  email: string;

  @Column({ length: 60 })
  city: string;

  @Column({ type: 'varchar', length: 10 })
  gender: Gender;

  @Column({ type: 'varchar', length: 20 })
  category: Category;

  @Column({ type: 'varchar', length: 60, nullable: true })
  sector: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  projectStage: ProjectStage | null;

  /** "ما أكثر ما يهمك أن تخرج به؟" */
  @Column({ type: 'json' })
  interests: Interest[];

  /** كيف عرف بالفعالية */
  @Column({ type: 'varchar', length: 60, nullable: true })
  source: string | null;

  @Column({ default: false })
  contactConsent: boolean;

  @Column({ default: false })
  photoConsent: boolean;

  @Column({ default: false })
  surveyConsent: boolean;

  /** رابط LinkedIn (اختياري، مطلوب إن أراد الظهور في قائمة التشبيك) */
  @Column({ type: 'varchar', length: 255, nullable: true })
  linkedinUrl: string | null;

  /** هل يريد الظهور في قائمة التشبيك؟ */
  @Column({ default: false })
  networkingOptIn: boolean;

  @Column({ type: 'varchar', length: 20, default: 'registered' })
  status: UserStatus;

  @CreateDateColumn()
  createdAt: Date;
}
