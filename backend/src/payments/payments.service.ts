
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  Payment,
  PaymentStatus,
  PaymentProvider,
  PaymentMode,
} from './entities/payment.entity';

import {
  Booking,
  BookingStatus,
} from '../bookings/entities/booking.entity';

import { CreatePaymentDto } from './dto/create-payment.dto';
import {
  SimulatePaymentDto,
  SimulatedPaymentResult,
} from './dto/simulate-payment.dto';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,

    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
  ) {}

  // Create a payment for a pet owner's booking
  async create(
    ownerId: number,
    dto: CreatePaymentDto,
  ): Promise<Payment> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: dto.bookingId },
      relations: {
        service: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.ownerId !== ownerId) {
      throw new ForbiddenException(
        'You are not allowed to pay for this booking',
      );
    }

    if (
      booking.status !== BookingStatus.PENDING &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        'Payment is not allowed for this booking status',
      );
    }

    const existingPendingPayment =
      await this.paymentsRepository.findOne({
        where: {
          bookingId: booking.id,
          status: PaymentStatus.PENDING,
        },
      });

    if (existingPendingPayment) {
      throw new ConflictException(
        'A pending payment already exists for this booking',
      );
    }

    const existingSuccessfulPayment =
      await this.paymentsRepository.findOne({
        where: {
          bookingId: booking.id,
          status: PaymentStatus.SUCCEEDED,
        },
      });

    if (existingSuccessfulPayment) {
      throw new ConflictException(
        'This booking has already been paid',
      );
    }

    const servicePrice = Number(booking.service.price);

    if (!Number.isFinite(servicePrice) || servicePrice <= 0) {
      throw new BadRequestException(
        'The service has an invalid price',
      );
    }

    const amountMinor = Math.round(servicePrice * 100);

    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
      throw new BadRequestException(
        'The payment amount is invalid',
      );
    }

    const currency = (
      process.env.PAYMENT_CURRENCY || 'BDT'
    ).toUpperCase();

    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new BadRequestException(
        'The configured payment currency is invalid',
      );
    }

    if (dto.currency !== currency) {
      throw new BadRequestException(
        `Only ${currency} payments are supported`,
      );
    }

    const payment = this.paymentsRepository.create({
      bookingId: booking.id,
      ownerId,
      amountMinor,
      currency,
      status: PaymentStatus.PENDING,
      provider: PaymentProvider.STRIPE,
      mode: PaymentMode.SIMULATED,
      paymentIntentId: null,
      checkoutSessionId: null,
      failureReason: null,
      paidAt: null,
      refundedAt: null,
    });

    return this.paymentsRepository.save(payment);
  }

  // Simulate payment success or failure during development
  async simulatePayment(
    ownerId: number,
    paymentId: number,
    dto: SimulatePaymentDto,
  ): Promise<Payment> {
    if (process.env.NODE_ENV === 'production') {
      throw new BadRequestException(
        'Simulated payments are disabled in production',
      );
    }

    const payment = await this.paymentsRepository.findOne({
      where: {
        id: paymentId,
        ownerId,
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (payment.mode !== PaymentMode.SIMULATED) {
      throw new BadRequestException(
        'This payment cannot be simulated',
      );
    }

    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException(
        'Only pending payments can be simulated',
      );
    }

    if (dto.result === SimulatedPaymentResult.SUCCEEDED) {
      payment.status = PaymentStatus.SUCCEEDED;
      payment.paidAt = new Date();
      payment.failureReason = null;
    } else if (dto.result === SimulatedPaymentResult.FAILED) {
      payment.status = PaymentStatus.FAILED;
      payment.paidAt = null;
      payment.failureReason = 'Simulated payment failure';
    } else {
      throw new BadRequestException(
        'Invalid simulated payment result',
      );
    }

    return this.paymentsRepository.save(payment);
  }

  // Pet owner: retrieve own payment history
  async findAllByOwner(ownerId: number): Promise<Payment[]> {
    return this.paymentsRepository.find({
      where: { ownerId },
      relations: {
        booking: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }
}
