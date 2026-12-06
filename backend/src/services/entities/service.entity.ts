
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum ServiceCategory {
  VETERINARY = 'VETERINARY',
  GROOMING = 'GROOMING',
  BOARDING = 'BOARDING',
  WELLNESS = 'WELLNESS',
}

@Entity('services')
@Index(['providerId'])
@Index(['category'])
export class Service {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  name: string;

  @Column({
    type: 'simple-enum',
    enum: ServiceCategory,
  })
  category: ServiceCategory;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'real' })
  price: number;

  @Column()
  durationMinutes: number;

  @Column({ default: true })
  isActive: boolean;

  @Column()
  providerId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'providerId' })
  provider: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
