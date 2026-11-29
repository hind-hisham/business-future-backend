import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { BoothApplication } from './booth-application.entity';
import { Visitor } from './visitor.entity';

/**
 * التذكرة: لكل زائر تذكرة، ولكل مشارك بوث تذكرته الخاصة. رقمها هو محتوى الـ QR.
 * إما userId (زائر) أو boothId (مشارك بوث)، وأحدهما فقط يكون معبّأ.
 */
@Entity('tickets')
export class Ticket {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 36, nullable: true })
  userId: string | null;

  @ManyToOne(() => Visitor, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'userId' })
  user: Visitor | null;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 36, nullable: true })
  boothId: string | null;

  @ManyToOne(() => BoothApplication, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'boothId' })
  booth: BoothApplication | null;

  @Index({ unique: true })
  @Column({ length: 40 })
  ticketNumber: string;

  @Column({ length: 40 })
  qrValue: string;

  @Column({ type: 'varchar', length: 12, default: 'pending' })
  attendance: 'pending' | 'attended' | 'no_show';

  @CreateDateColumn()
  createdAt: Date;
}
