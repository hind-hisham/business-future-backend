import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { StaffRole } from '../common/enums';

/** حساب موظف (إدارة / متطوع / مستشار) لتسجيل الدخول إلى لوحة الإدارة وشاشات يوم الفعالية */
@Entity('staff_users')
export class StaffUser {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  @Index({ unique: true })
  @Column({ length: 190 })
  email: string;

  @Column({ length: 100 })
  passwordHash: string;

  @Column({ type: 'varchar', length: 20 })
  role: StaffRole;

  /** يُملأ لحساب المستشار ليرى مواعيد عياداته فقط */
  @Column({ type: 'varchar', length: 36, nullable: true })
  consultantId: string | null;

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
