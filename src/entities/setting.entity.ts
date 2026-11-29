import { Column, Entity, PrimaryColumn } from 'typeorm';

/** إعدادات عامة (مفتاح / قيمة): المكان، موعد رسالة التأكيد، وغيرها */
@Entity('settings')
export class Setting {
  @PrimaryColumn({ length: 60 })
  key: string;

  @Column({ type: 'text' })
  value: string;
}
