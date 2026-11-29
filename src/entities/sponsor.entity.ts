import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { SponsorTier } from '../common/enums';

@Entity('sponsors')
export class Sponsor {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 10 })
  tier: SponsorTier;

  /** رابط الصورة أو data URL */
  @Column({ type: 'mediumtext', nullable: true })
  logo: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  link: string | null;
}
