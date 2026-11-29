import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { SlotStatus } from '../common/enums';
import { Clinic } from './clinic.entity';

/** موعد استشارة داخل عيادة */
@Entity('slots')
export class Slot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ length: 36 })
  clinicId: string;

  @ManyToOne(() => Clinic, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'clinicId' })
  clinic: Clinic;

  /** "19:00" */
  @Column({ length: 5 })
  startTime: string;

  @Column({ type: 'varchar', length: 10, default: 'open' })
  status: SlotStatus;
}
