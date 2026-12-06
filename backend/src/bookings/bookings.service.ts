
import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  Booking,
  BookingStatus,
  CancellationRequestStatus,
  RefundStatus,
} from './entities/booking.entity';

import { CreateBookingDto } from './dto/create-booking.dto';
import { PetsService } from '../pets/pets.service';
import { ServicesService } from '../services/services.service';
import { User, UserRole } from '../users/entities/user.entity';

import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/entities/notification.entity';

import { AvailabilityService } from '../availability/availability.service';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,

    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,

    private readonly petsService: PetsService,
    private readonly servicesService: ServicesService,
    private readonly notificationsService: NotificationsService,
    private readonly availabilityService: AvailabilityService,
  ) {}

  /**
   * Sends notifications without allowing notification failures
   * to interrupt an already-completed booking operation.
   */
  private async sendNotificationSafely(
    userId: number,
    title: string,
    message: string,
    type: NotificationType,
    bookingId: number,
  ): Promise<void> {
    try {
      await this.notificationsService.create(
        userId,
        title,
        message,
        type,
        bookingId,
      );
    } catch (error) {
      console.error(
        `Failed to create notification for user ${userId}, booking ${bookingId}:`,
        error,
      );
    }
  }

  // CREATE BOOKING
  async create(
    ownerId: number,
    dto: CreateBookingDto,
  ): Promise<Booking> {
    const pet = await this.petsService.findOne(dto.petId, ownerId);
    const service = await this.servicesService.findOne(dto.serviceId);

    // A replacement appointment must be explicitly linked to an
    // admin-approved cancellation owned by this pet owner.
    let originalBooking: Booking | null = null;
    if (dto.rebookedFromBookingId) {
      originalBooking = await this.bookingsRepository.findOne({
        where: { id: dto.rebookedFromBookingId, ownerId },
        relations: { service: true },
      });
      if (!originalBooking) {
        throw new NotFoundException('Original cancelled booking not found');
      }
      if (
        originalBooking.status !== BookingStatus.CANCELLED ||
        originalBooking.cancellationRequestStatus !== CancellationRequestStatus.APPROVED
      ) {
        throw new BadRequestException('Only an admin-approved cancelled appointment can be rebooked');
      }
      if (originalBooking.petId !== pet.id) {
        throw new BadRequestException('A replacement appointment must be for the same pet');
      }
      if (originalBooking.providerId === service.providerId) {
        throw new BadRequestException('Choose a different veterinarian for the replacement appointment');
      }
      if (originalBooking.service?.category !== 'VETERINARY' || service.category !== 'VETERINARY') {
        throw new BadRequestException('A cancelled veterinary appointment must be replaced with another veterinary service');
      }
      if (originalBooking.refundStatus !== RefundStatus.NONE) {
        throw new ConflictException('This appointment already has a refund request or refund decision');
      }
      const existingReplacement = await this.bookingsRepository.findOne({
        where: { rebookedFromBookingId: originalBooking.id },
      });
      if (existingReplacement) {
        throw new ConflictException('A replacement appointment has already been created for this cancellation');
      }
    }

    if (service.providerId === ownerId) {
      throw new BadRequestException(
        'You cannot book your own service',
      );
    }

    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(dto.bookingTime)) {
      throw new BadRequestException(
        'Booking time must use HH:mm format',
      );
    }

    const requestedDate = new Date(
      `${dto.bookingDate}T${dto.bookingTime}:00`,
    );

    if (Number.isNaN(requestedDate.getTime())) {
      throw new BadRequestException(
        'Invalid booking date or time',
      );
    }

    if (requestedDate <= new Date()) {
      throw new BadRequestException(
        'Booking must be scheduled in the future',
      );
    }

    const [hours, minutes] = dto.bookingTime.split(':').map(Number);

    const requestedStart = hours * 60 + minutes;

    const requestedEnd =
      requestedStart + service.durationMinutes;

    if (requestedEnd > 24 * 60) {
      throw new BadRequestException(
        'This service cannot be scheduled past midnight',
      );
    }

    // VALIDATE PROVIDER AVAILABILITY
    // This checks weekly schedules, date exceptions,
    // existing bookings, working hours, and slot intervals.
    const availableSlots =
      await this.availabilityService.getAvailableSlots(
        service.id,
        dto.bookingDate,
      );

    if (!availableSlots.includes(dto.bookingTime)) {
      throw new BadRequestException(
        'The requested time is not available. Please select an available appointment slot.',
      );
    }

    // CHECK AVAILABILITY AND SAVE THE BOOKING IN ONE TRANSACTION.
    const savedBooking =
      await this.bookingsRepository.manager.transaction(
        async (manager) => {
          const transactionRepository =
            manager.getRepository(Booking);

          // RECHECK EXISTING BOOKINGS INSIDE TRANSACTION
          const existingBookings =
            await transactionRepository.find({
              where: [
                {
                  providerId: service.providerId,
                  bookingDate: dto.bookingDate,
                  status: BookingStatus.PENDING,
                },
                {
                  providerId: service.providerId,
                  bookingDate: dto.bookingDate,
                  status: BookingStatus.CONFIRMED,
                },
              ],
              relations: {
                service: true,
              },
            });

          const hasConflict = existingBookings.some((existing) => {
            const [existingHours, existingMinutes] =
              existing.bookingTime.split(':').map(Number);

            const existingStart =
              existingHours * 60 + existingMinutes;

            const existingEnd =
              existingStart + existing.service.durationMinutes;

            return (
              requestedStart < existingEnd &&
              requestedEnd > existingStart
            );
          });

          if (hasConflict) {
            throw new ConflictException(
              'This provider already has a booking during that time',
            );
          }

          // CREATE BOOKING
          const booking = transactionRepository.create({
            ownerId,
            providerId: service.providerId,
            petId: pet.id,
            serviceId: service.id,
            bookingDate: dto.bookingDate,
            bookingTime: dto.bookingTime,
            notes: dto.notes?.trim() || null,
            status: BookingStatus.PENDING,
            rebookedFromBookingId: originalBooking?.id ?? null,
          });

          return transactionRepository.save(booking);
        },
      );

    // SEND NOTIFICATION ONLY AFTER TRANSACTION COMMITS.
    await this.sendNotificationSafely(
      savedBooking.providerId,
      'New Booking Request',
      `You have received a new booking request for ${service.name} on ${savedBooking.bookingDate} at ${savedBooking.bookingTime}.`,
      NotificationType.BOOKING_CREATED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // GET OWNER BOOKINGS
  async findAllByOwner(ownerId: number): Promise<Booking[]> {
    return this.bookingsRepository.find({
      where: { ownerId },
      relations: {
        pet: true,
        service: true,
        provider: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  // GET PROVIDER BOOKINGS
  async findAllByProvider(providerId: number): Promise<Booking[]> {
    return this.bookingsRepository.find({
      where: { providerId },
      relations: {
        pet: true,
        service: true,
        owner: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  // GET ALL BOOKINGS FOR ADMIN
  async findAllForAdmin(): Promise<Booking[]> {
    return this.bookingsRepository.find({
      relations: {
        pet: true,
        service: true,
        provider: true,
        owner: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  // UPDATE BOOKING STATUS
  async updateStatus(
    bookingId: number,
    providerId: number,
    status: BookingStatus,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: {
        id: bookingId,
        providerId,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const allowedTransitions: Record<
      BookingStatus,
      BookingStatus[]
    > = {
      [BookingStatus.PENDING]: [
        BookingStatus.CONFIRMED,
        BookingStatus.REJECTED,
      ],
      [BookingStatus.CONFIRMED]: [
        BookingStatus.COMPLETED,
      ],
      [BookingStatus.REJECTED]: [],
      [BookingStatus.CANCELLED]: [],
      [BookingStatus.COMPLETED]: [],
    };

    if (!allowedTransitions[booking.status].includes(status)) {
      throw new BadRequestException(
        `Cannot change booking status from ${booking.status} to ${status}`,
      );
    }

    booking.status = status;

    const savedBooking =
      await this.bookingsRepository.save(booking);

    if (status === BookingStatus.CONFIRMED) {
      await this.sendNotificationSafely(
        savedBooking.ownerId,
        'Booking Confirmed',
        'Your booking has been confirmed.',
        NotificationType.BOOKING_CONFIRMED,
        savedBooking.id,
      );
    } else if (status === BookingStatus.REJECTED) {
      await this.sendNotificationSafely(
        savedBooking.ownerId,
        'Booking Rejected',
        'Your booking request has been rejected.',
        NotificationType.BOOKING_REJECTED,
        savedBooking.id,
      );
    } else if (status === BookingStatus.COMPLETED) {
      await this.sendNotificationSafely(
        savedBooking.ownerId,
        'Booking Completed',
        'Your service appointment has been completed.',
        NotificationType.BOOKING_COMPLETED,
        savedBooking.id,
      );
    }

    return savedBooking;
  }

  // REQUEST BOOKING CANCELLATION
  async requestCancellation(
    bookingId: number,
    providerId: number,
    reason: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: {
        id: bookingId,
        providerId,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException(
        'Only confirmed bookings can have a cancellation request',
      );
    }

    if (
      booking.cancellationRequestStatus ===
      CancellationRequestStatus.REQUESTED
    ) {
      throw new ConflictException(
        'A cancellation request is already awaiting admin review',
      );
    }

    if (
      booking.cancellationRequestStatus ===
      CancellationRequestStatus.APPROVED
    ) {
      throw new ConflictException(
        'This booking has already been approved for cancellation',
      );
    }

    if (!reason?.trim()) {
      throw new BadRequestException(
        'A cancellation reason is required',
      );
    }

    booking.cancellationRequestStatus =
      CancellationRequestStatus.REQUESTED;

    booking.cancellationReason = reason.trim();
    booking.cancellationAdminNote = null;
    booking.cancellationRequestedAt = new Date();
    booking.cancellationReviewedAt = null;
    booking.cancellationReviewedBy = null;

    const savedBooking =
      await this.bookingsRepository.save(booking);

    const activeAdmins = await this.usersRepository.find({
      where: {
        role: UserRole.ADMIN,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    await Promise.all(
      activeAdmins.map((admin) =>
        this.sendNotificationSafely(
          admin.id,
          'Cancellation Request Requires Review',
          `A provider has requested cancellation of booking #${savedBooking.id}. Reason: ${savedBooking.cancellationReason}`,
          NotificationType.CANCELLATION_REQUESTED,
          savedBooking.id,
        ),
      ),
    );

    return savedBooking;
  }

  // ADMIN REVIEWS CANCELLATION
  async reviewCancellation(
    bookingId: number,
    adminId: number,
    decision: 'APPROVE' | 'REJECT',
    note?: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (
      booking.cancellationRequestStatus !==
      CancellationRequestStatus.REQUESTED
    ) {
      throw new BadRequestException(
        'This booking has no pending cancellation request',
      );
    }

    booking.cancellationRequestStatus =
      decision === 'APPROVE'
        ? CancellationRequestStatus.APPROVED
        : CancellationRequestStatus.REJECTED;

    booking.cancellationAdminNote = note?.trim() || null;
    booking.cancellationReviewedBy = adminId;
    booking.cancellationReviewedAt = new Date();

    if (decision === 'APPROVE') {
      booking.status = BookingStatus.CANCELLED;
    }

    const savedBooking =
      await this.bookingsRepository.save(booking);

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      decision === 'APPROVE'
        ? 'Cancellation Approved'
        : 'Cancellation Rejected',
      decision === 'APPROVE'
        ? 'Your booking cancellation request has been approved.'
        : 'Your booking cancellation request has been rejected.',
      decision === 'APPROVE'
        ? NotificationType.BOOKING_CANCELLED
        : NotificationType.CANCELLATION_REJECTED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // OWNER REQUESTS REFUND
  async requestRefund(
    bookingId: number,
    ownerId: number,
    reason: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: {
        id: bookingId,
        ownerId,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (
      booking.status !== BookingStatus.CANCELLED ||
      booking.cancellationRequestStatus !==
        CancellationRequestStatus.APPROVED
    ) {
      throw new BadRequestException(
        'A refund can only be requested for a booking cancelled with admin approval',
      );
    }

    if (booking.refundStatus !== RefundStatus.NONE) {
      throw new ConflictException(
        'A refund request has already been submitted for this booking',
      );
    }

    const replacementBooking = await this.bookingsRepository.findOne({
      where: { rebookedFromBookingId: booking.id },
    });
    if (replacementBooking) {
      throw new ConflictException(
        'This cancelled appointment has already been used for a replacement booking and cannot also be refunded',
      );
    }

    if (!reason?.trim()) {
      throw new BadRequestException(
        'A refund reason is required',
      );
    }

    booking.refundStatus = RefundStatus.REQUESTED;
    booking.refundReason = reason.trim();
    booking.refundRequestedAt = new Date();

    const savedBooking =
      await this.bookingsRepository.save(booking);

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      'Refund Request Submitted',
      `Your refund request for booking #${savedBooking.id} has been submitted and is awaiting admin review.`,
      NotificationType.REFUND_UPDATED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // ADMIN REVIEWS REFUND
  async reviewRefund(
    bookingId: number,
    adminId: number,
    decision: 'APPROVE' | 'REJECT',
    note?: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.refundStatus !== RefundStatus.REQUESTED) {
      throw new BadRequestException(
        'This booking has no pending refund request',
      );
    }

    booking.refundStatus =
      decision === 'APPROVE'
        ? RefundStatus.APPROVED
        : RefundStatus.REJECTED;

    booking.refundAdminNote = note?.trim() || null;
    booking.refundReviewedBy = adminId;
    booking.refundReviewedAt = new Date();

    const savedBooking =
      await this.bookingsRepository.save(booking);

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      decision === 'APPROVE'
        ? 'Refund Approved'
        : 'Refund Rejected',
      decision === 'APPROVE'
        ? `Your refund request for booking #${savedBooking.id} has been approved.`
        : `Your refund request for booking #${savedBooking.id} has been rejected.`,
      NotificationType.REFUND_UPDATED,
      savedBooking.id,
    );

    return savedBooking;
  }

  // ADMIN PROCESSES REFUND
  async processRefund(
    bookingId: number,
    transactionReference: string,
  ): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.refundStatus !== RefundStatus.APPROVED) {
      throw new BadRequestException(
        'Only an approved refund can be marked as processed',
      );
    }

    if (!transactionReference?.trim()) {
      throw new BadRequestException(
        'A payment transaction reference is required',
      );
    }

    booking.refundStatus = RefundStatus.PROCESSED;
    booking.refundTransactionReference =
      transactionReference.trim();
    booking.refundProcessedAt = new Date();

    const savedBooking =
      await this.bookingsRepository.save(booking);

    await this.sendNotificationSafely(
      savedBooking.ownerId,
      'Refund Processed',
      `Your refund for booking #${savedBooking.id} has been marked as processed. Transaction reference: ${savedBooking.refundTransactionReference}.`,
      NotificationType.REFUND_UPDATED,
      savedBooking.id,
    );

    return savedBooking;
  }
}
