import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BoothStatus, BoothType, CompanySize } from '../common/enums';

/**
 * طلب بوث = حساب مشارك البوث. مسار مستقل عن الزوار، وله تذكرته وبروفايله.
 * البريد فريد: لا يمكن تقديم أكثر من طلب بوث واحد.
 * الطلبات يراها فريق الإدارة فقط، وصاحب الطلب يرى طلبه.
 */
@Entity('booth_applications')
export class BoothApplication {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 10 })
  type: BoothType;

  @Column({ length: 150 })
  businessName: string;

  @Column({ length: 120 })
  founderName: string;

  @Column({ length: 30 })
  phone: string;

  @Index({ unique: true })
  @Column({ length: 190 })
  email: string;

  @Column({ length: 60 })
  sector: string;

  @Column({ length: 60 })
  city: string;

  /** 1–12 */
  @Column({ type: 'tinyint' })
  foundedMonth: number;

  @Column({ type: 'smallint' })
  foundedYear: number;

  @Column({ type: 'varchar', length: 6 })
  size: CompanySize;

  @Column({ type: 'text' })
  description: string;

  /** ماذا ستعرضون على البوث؟ */
  @Column({ type: 'text' })
  displayPlan: string;

  @Column({ type: 'json' })
  links: { instagram?: string; x?: string; linkedin?: string; website?: string };

  /** أسماء الملفات (الرفع الفعلي يُضاف لاحقًا) */
  @Column({ type: 'json' })
  files: string[];

  @Column({ type: 'json' })
  needs: string[];

  /** مفاتيح الموافقات التي وافق عليها المتقدم */
  @Column({ type: 'json' })
  consents: string[];

  @Column({ type: 'varchar', length: 14, default: 'submitted' })
  status: BoothStatus;

  @Column({ type: 'varchar', length: 20, nullable: true })
  boothNumber: string | null;

  /** ملاحظة الإدارة: المعلومات الإضافية المطلوبة من المتقدم (عند حالة needs_info) */
  @Column({ type: 'text', nullable: true })
  adminNote: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
