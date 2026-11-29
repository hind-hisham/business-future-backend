import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Consultant } from './consultant.entity';

@Entity('clinics')
export class Clinic {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  /** إيموجي يظهر بجانب الاسم */
  @Column({ length: 16, default: '💡' })
  icon: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'json' })
  topics: string[];

  @Column({ length: 36 })
  consultantId: string;

  @ManyToOne(() => Consultant, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'consultantId' })
  consultant: Consultant;

  /** false = الحجز موقوف */
  @Column({ default: true })
  bookingOpen: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
