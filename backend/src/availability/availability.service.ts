
import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { ProviderAvailability } from './entities/provider-availability.entity';
import { AvailabilityException } from './entities/availability-exception.entity';

import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';

import { CreateAvailabilityExceptionDto } from './dto/create-availability-exception.dto';
import { UpdateAvailabilityExceptionDto } from './dto/update-availability-exception.dto';

import { Service } from '../services/entities/service.entity';

import {
  Booking,
  BookingStatus,
} from '../bookings/entities/booking.entity';

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectRepository(ProviderAvailability)
    private readonly availabilityRepository: Repository<ProviderAvailability>,

    @InjectRepository(AvailabilityException)
    private readonly exceptionsRepository: Repository<AvailabilityException>,

    @InjectRepository(Service)
    private readonly servicesRepository: Repository<Service>,

    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
  ) {}

  // CONVERT HH:mm TO MINUTES
  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  // VALIDATE WORKING HOURS
  private validateWorkingHours(
    startTime: string,
    endTime: string,
  ): void {
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

    if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
      throw new BadRequestException(
        'Working hours must use HH:mm format',
      );
    }

    if (this.timeToMinutes(endTime) <= this.timeToMinutes(startTime)) {
      throw new BadRequestException(
        'Closing time must be later than opening time',
      );
    }
  }

  // VALIDATE DATE
  private validateDate(date: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException(
        'Date must use YYYY-MM-DD format',
      );
    }

    const [year, month, day] = date.split('-').map(Number);
    const parsedDate = new Date(year, month - 1, day);

    if (
      parsedDate.getFullYear() !== year ||
      parsedDate.getMonth() !== month - 1 ||
      parsedDate.getDate() !== day
    ) {
      throw new BadRequestException('Invalid calendar date');
    }

    return parsedDate;
  }

  // CREATE WEEKLY AVAILABILITY
  async createSchedule(
    providerId: number,
    dto: CreateAvailabilityDto,
  ): Promise<ProviderAvailability> {
    this.validateWorkingHours(dto.startTime, dto.endTime);

    const existing = await this.availabilityRepository.findOne({
      where: {
        providerId,
        dayOfWeek: dto.dayOfWeek,
      },
    });

    if (existing) {
      throw new ConflictException(
        'A schedule already exists for this day',
      );
    }

    const schedule = this.availabilityRepository.create({
      providerId,
      dayOfWeek: dto.dayOfWeek,
      startTime: dto.startTime,
      endTime: dto.endTime,
      isAvailable: dto.isAvailable,
    });

    return this.availabilityRepository.save(schedule);
  }

  // GET PROVIDER'S WEEKLY AVAILABILITY
  async findMySchedule(
    providerId: number,
  ): Promise<ProviderAvailability[]> {
    return this.availabilityRepository.find({
      where: { providerId },
      order: { dayOfWeek: 'ASC' },
    });
  }

  // UPDATE WEEKLY AVAILABILITY
  async updateSchedule(
    providerId: number,
    scheduleId: number,
    dto: UpdateAvailabilityDto,
  ): Promise<ProviderAvailability> {
    const schedule = await this.availabilityRepository.findOne({
      where: {
        id: scheduleId,
        providerId,
      },
    });

    if (!schedule) {
      throw new NotFoundException('Availability schedule not found');
    }

    const updatedDay = dto.dayOfWeek ?? schedule.dayOfWeek;
    const updatedStart = dto.startTime ?? schedule.startTime;
    const updatedEnd = dto.endTime ?? schedule.endTime;

    this.validateWorkingHours(updatedStart, updatedEnd);

    if (dto.dayOfWeek !== undefined) {
      const duplicate = await this.availabilityRepository.findOne({
        where: {
          providerId,
          dayOfWeek: updatedDay,
        },
      });

      if (duplicate && duplicate.id !== schedule.id) {
        throw new ConflictException(
          'A schedule already exists for this day',
        );
      }
    }

    Object.assign(schedule, dto);

    return this.availabilityRepository.save(schedule);
  }

  // DELETE WEEKLY AVAILABILITY
  async deleteSchedule(
    providerId: number,
    scheduleId: number,
  ): Promise<void> {
    const schedule = await this.availabilityRepository.findOne({
      where: {
        id: scheduleId,
        providerId,
      },
    });

    if (!schedule) {
      throw new NotFoundException('Availability schedule not found');
    }

    await this.availabilityRepository.remove(schedule);
  }

  // CREATE DATE-SPECIFIC AVAILABILITY EXCEPTION
  async createException(
    providerId: number,
    dto: CreateAvailabilityExceptionDto,
  ): Promise<AvailabilityException> {
    this.validateDate(dto.exceptionDate);

    if (dto.isUnavailable && (dto.startTime || dto.endTime)) {
      throw new BadRequestException(
        'A full-day closure cannot include working hours',
      );
    }

    if (!dto.isUnavailable) {
      if (Boolean(dto.startTime) !== Boolean(dto.endTime)) {
        throw new BadRequestException(
          'Both start time and end time are required for special hours',
        );
      }

      if (dto.startTime && dto.endTime) {
        this.validateWorkingHours(dto.startTime, dto.endTime);
      }
    }

    const existing = await this.exceptionsRepository.findOne({
      where: {
        providerId,
        exceptionDate: dto.exceptionDate,
      },
    });

    if (existing) {
      throw new ConflictException(
        'An availability exception already exists for this date',
      );
    }

    const exception = this.exceptionsRepository.create({
      providerId,
      exceptionDate: dto.exceptionDate,
      isUnavailable: dto.isUnavailable,
      startTime: dto.isUnavailable ? null : dto.startTime ?? null,
      endTime: dto.isUnavailable ? null : dto.endTime ?? null,
      reason: dto.reason ?? null,
    });

    return this.exceptionsRepository.save(exception);
  }

  // GET PROVIDER'S DATE-SPECIFIC EXCEPTIONS
  async findMyExceptions(
    providerId: number,
  ): Promise<AvailabilityException[]> {
    return this.exceptionsRepository.find({
      where: { providerId },
      order: { exceptionDate: 'ASC' },
    });
  }

  // UPDATE DATE-SPECIFIC AVAILABILITY EXCEPTION
  async updateException(
    providerId: number,
    exceptionId: number,
    dto: UpdateAvailabilityExceptionDto,
  ): Promise<AvailabilityException> {
    const exception = await this.exceptionsRepository.findOne({
      where: {
        id: exceptionId,
        providerId,
      },
    });

    if (!exception) {
      throw new NotFoundException(
        'Availability exception not found',
      );
    }

    const updatedDate = dto.exceptionDate ?? exception.exceptionDate;
    this.validateDate(updatedDate);

    const duplicate = await this.exceptionsRepository.findOne({
      where: {
        providerId,
        exceptionDate: updatedDate,
      },
    });

    if (duplicate && duplicate.id !== exception.id) {
      throw new ConflictException(
        'An availability exception already exists for this date',
      );
    }

    const updatedIsUnavailable =
      dto.isUnavailable ?? exception.isUnavailable;

    const updatedStartTime =
      dto.startTime !== undefined
        ? dto.startTime
        : exception.startTime;

    const updatedEndTime =
      dto.endTime !== undefined
        ? dto.endTime
        : exception.endTime;

    if (updatedIsUnavailable) {
      if (dto.startTime !== undefined || dto.endTime !== undefined) {
        throw new BadRequestException(
          'A full-day closure cannot include working hours',
        );
      }

      exception.startTime = null;
      exception.endTime = null;
    } else {
      if (Boolean(updatedStartTime) !== Boolean(updatedEndTime)) {
        throw new BadRequestException(
          'Both start time and end time are required for special hours',
        );
      }

      if (updatedStartTime && updatedEndTime) {
        this.validateWorkingHours(
          updatedStartTime,
          updatedEndTime,
        );
      }

      exception.startTime = updatedStartTime;
      exception.endTime = updatedEndTime;
    }

    exception.exceptionDate = updatedDate;
    exception.isUnavailable = updatedIsUnavailable;

    if (dto.reason !== undefined) {
      exception.reason = dto.reason;
    }

    return this.exceptionsRepository.save(exception);
  }

  // DELETE DATE-SPECIFIC AVAILABILITY EXCEPTION
  async deleteException(
    providerId: number,
    exceptionId: number,
  ): Promise<void> {
    const exception = await this.exceptionsRepository.findOne({
      where: {
        id: exceptionId,
        providerId,
      },
    });

    if (!exception) {
      throw new NotFoundException(
        'Availability exception not found',
      );
    }

    await this.exceptionsRepository.remove(exception);
  }

  // GET AVAILABLE APPOINTMENT SLOTS FOR A SERVICE AND DATE
  async getAvailableSlots(
    serviceId: number,
    date: string,
  ): Promise<string[]> {
    const parsedDate = this.validateDate(date);

    const service = await this.servicesRepository.findOne({
      where: {
        id: serviceId,
        isActive: true,
      },
    });

    if (!service) {
      throw new NotFoundException('Active service not found');
    }

    if (
      !Number.isInteger(service.durationMinutes) ||
      service.durationMinutes <= 0
    ) {
      throw new BadRequestException(
        'Service duration is invalid',
      );
    }

    const dayOfWeek = parsedDate.getDay();

    const schedule = await this.availabilityRepository.findOne({
      where: {
        providerId: service.providerId,
        dayOfWeek,
        isAvailable: true,
      },
    });

    if (!schedule) {
      return [];
    }

    let startTime = schedule.startTime;
    let endTime = schedule.endTime;

    // CHECK DATE-SPECIFIC EXCEPTION
    const exception = await this.exceptionsRepository.findOne({
      where: {
        providerId: service.providerId,
        exceptionDate: date,
      },
    });

    if (exception) {
      if (exception.isUnavailable) {
        return [];
      }

      if (exception.startTime || exception.endTime) {
        if (!exception.startTime || !exception.endTime) {
          throw new BadRequestException(
            'Special availability must include both start and end times',
          );
        }

        this.validateWorkingHours(
          exception.startTime,
          exception.endTime,
        );

        startTime = exception.startTime;
        endTime = exception.endTime;
      }
    }

    const openingMinutes = this.timeToMinutes(startTime);
    const closingMinutes = this.timeToMinutes(endTime);

    // FIND EXISTING PENDING AND CONFIRMED BOOKINGS
    const existingBookings = await this.bookingsRepository.find({
      where: {
        providerId: service.providerId,
        bookingDate: date,
        status: In([
          BookingStatus.PENDING,
          BookingStatus.CONFIRMED,
        ]),
      },
      relations: {
        service: true,
      },
    });

    const availableSlots: string[] = [];

    const SLOT_INTERVAL_MINUTES = 15;

    for (
      let slotStart = openingMinutes;
      slotStart + service.durationMinutes <= closingMinutes;
      slotStart += SLOT_INTERVAL_MINUTES
    ) {
      const slotEnd = slotStart + service.durationMinutes;

      const hasConflict = existingBookings.some((booking) => {
        const bookingStart = this.timeToMinutes(
          booking.bookingTime,
        );

        const bookingEnd =
          bookingStart + booking.service.durationMinutes;

        return slotStart < bookingEnd && slotEnd > bookingStart;
      });

      if (!hasConflict) {
        const hours = Math.floor(slotStart / 60);
        const minutes = slotStart % 60;

        const formattedTime =
          `${String(hours).padStart(2, '0')}:` +
          `${String(minutes).padStart(2, '0')}`;

        if (date === this.getTodayDate()) {
          const currentMinutes =
            new Date().getHours() * 60 +
            new Date().getMinutes();

          if (slotStart <= currentMinutes) {
            continue;
          }
        }

        availableSlots.push(formattedTime);
      }
    }

    return availableSlots;
  }

  // GET TODAY'S DATE
  private getTodayDate(): string {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}
