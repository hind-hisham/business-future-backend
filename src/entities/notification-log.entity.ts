import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * سجل كل رسالة (إيميل / واتساب) حاولت المنصة إرسالها.
 * status: sent = أُرسلت | skipped = لم تُرسل لأن المفاتيح غير مضافة (وضع التجربة) | failed = فشل الإرسال
 */
@Entity('notification_logs')
export class NotificationLog {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'varchar', length: 10 })
  channel: 'email' | 'whatsapp';

  @Column({ length: 190 })
  recipient: string;

  @Column({ length: 40 })
  template: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  subject: string | null;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'varchar', length: 10 })
  status: 'sent' | 'skipped' | 'failed';

  @Column({ type: 'text', nullable: true })
  error: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
