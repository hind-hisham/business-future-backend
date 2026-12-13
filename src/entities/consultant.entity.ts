import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('consultants')
export class Consultant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  @Column({ length: 120 })
  specialty: string;

  @Column({ type: 'text' })
  bio: string;

  @Column({ length: 30 })
  whatsapp: string;

  @Column({ length: 190 })
  email: string;

  /** صورة المستشار (رابط Cloudinary) */
  @Column({ type: 'varchar', length: 500, nullable: true })
  photoUrl: string | null;
}
