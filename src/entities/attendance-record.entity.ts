import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type AttendanceMethod = 'qr' | 'name' | 'phone' | 'email' | 'manual';

/**
 * جدول الحضور: صف واحد لكل شخص سُجّل حضوره (زائر أو صاحب بوث).
 * هو المرجع الوحيد لمن حضر: شاشة دخول العيادات وقوائم الانتظار تعتمد عليه.
 * وجود الصف = الشخص حاضر. (visitorId أو boothId، وأحدهما فقط)
 */
@Entity('attendance')
export class AttendanceRecord {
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

  /** كيف سُجّل: مسح باركود، أو بحث بالاسم/الجوال/الإيميل، أو يدويًا */
  @Column({ type: 'varchar', length: 10 })
  method: AttendanceMethod;

  /** اسم الموظف الذي سجّل الحضور */
  @Column({ type: 'varchar', length: 120, nullable: true })
  checkedInBy: string | null;

  @CreateDateColumn()
  checkedInAt: Date;
}
