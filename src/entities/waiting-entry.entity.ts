import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Clinic } from './clinic.entity';
import { Visitor } from './visitor.entity';

/** منتظر في قائمة انتظار عيادة ممتلئة */
@Entity('waiting_list')
@Unique(['userId', 'clinicId'])
export class WaitingEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 36 })
  userId: string;

  @ManyToOne(() => Visitor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: Visitor;

  @Column({ length: 36 })
  clinicId: string;

  @ManyToOne(() => Clinic, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'clinicId' })
  clinic: Clinic;

  /** سؤاله، ينتقل مع الحجز عند ترقيته */
  @Column({ length: 255 })
  question: string;

  @CreateDateColumn()
  createdAt: Date;
}
