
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
import { Booking } from '../../bookings/entities/booking.entity';

export enum PaymentStatus {
  PENDING = 'PENDING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export enum PaymentProvider {
  STRIPE = 'STRIPE',
}

export enum PaymentMode {
  SIMULATED = 'SIMULATED',
  LIVE = 'LIVE',
}

@Entity('payments')
@Index(['bookingId'])
@Index(['ownerId'])
@Index(['status'])
export class Payment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  bookingId!: number;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking!: Booking;

  @Column()
  ownerId!: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'ownerId' })
  owner!: User;

  // Amount in the smallest currency unit.
  // Example: 2500 = USD 25.00
  @Column({ type: 'integer' })
  amountMinor!: number;

  @Column({ length: 3 })
  currency!: string;

  @Column({
    type: 'simple-enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  status!: PaymentStatus;

  @Column({
    type: 'simple-enum',
    enum: PaymentProvider,
    default: PaymentProvider.STRIPE,
  })
  provider!: PaymentProvider;

  @Column({
    type: 'simple-enum',
    enum: PaymentMode,
    default: PaymentMode.SIMULATED,
  })
  mode!: PaymentMode;

  @Column({ type: 'text', nullable: true, unique: true })
  paymentIntentId!: string | null;

  @Column({ type: 'text', nullable: true, unique: true })
  checkoutSessionId!: string | null;

  @Column({ type: 'text', nullable: true })
  failureReason!: string | null;

  @Column({ type: 'datetime', nullable: true })
  paidAt!: Date | null;

  @Column({ type: 'datetime', nullable: true })
  refundedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
