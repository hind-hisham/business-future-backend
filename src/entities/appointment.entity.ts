import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AppointmentStatus } from '../common/enums';
import { Clinic } from './clinic.entity';
import { Slot } from './slot.entity';
import { Visitor } from './visitor.entity';

/** حجز زائر في عيادة */
@Entity('appointments')
@Index(['clinicId', 'status'])
export class Appointment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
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

  @Index()
  @Column({ length: 36 })
  slotId: string;

  @ManyToOne(() => Slot, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'slotId' })
  slot: Slot;

  /** السؤال أو المشكلة (200 حرفًا كحد أقصى) */
  @Column({ length: 255 })
  question: string;

  @Column({ type: 'varchar', length: 12, default: 'booked' })
  status: AppointmentStatus;

  @CreateDateColumn()
  createdAt: Date;
}
