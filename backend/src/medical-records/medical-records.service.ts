
import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  Booking,
  BookingStatus,
} from '../bookings/entities/booking.entity';
import { Pet } from '../pets/entities/pet.entity';
import {
  ServiceCategory,
} from '../services/entities/service.entity';
import { User, UserRole } from '../users/entities/user.entity';

import { MedicalRecord } from './entities/medical-record.entity';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';

@Injectable()
export class MedicalRecordsService {
  constructor(
    @InjectRepository(MedicalRecord)
    private readonly recordsRepository: Repository<MedicalRecord>,

    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,

    @InjectRepository(Pet)
    private readonly petsRepository: Repository<Pet>,

    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async create(
    veterinarianId: number,
    dto: CreateMedicalRecordDto,
  ): Promise<MedicalRecord> {
    const veterinarian = await this.usersRepository.findOne({
      where: {
        id: veterinarianId,
        role: UserRole.VETERINARIAN,
        isActive: true,
      },
    });

    if (!veterinarian) {
      throw new ForbiddenException(
        'Only an active veterinarian can create medical records',
      );
    }

    const booking = await this.bookingsRepository.findOne({
      where: {
        id: dto.bookingId,
        providerId: veterinarianId,
      },
      relations: {
        service: true,
        pet: true,
      },
    });

    if (!booking) {
      throw new NotFoundException(
        'Booking not found or not assigned to you',
      );
    }

    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException(
        'Medical records can only be created for completed bookings',
      );
    }

    if (booking.service.category !== ServiceCategory.VETERINARY) {
      throw new BadRequestException(
        'Medical records can only be created for veterinary services',
      );
    }

    const existingRecord = await this.recordsRepository.findOne({
      where: { bookingId: booking.id },
    });

    if (existingRecord) {
      throw new ConflictException(
        'A medical record already exists for this booking',
      );
    }

    if (dto.examinationDate > new Date().toISOString().slice(0, 10)) {
      throw new BadRequestException(
        'Examination date cannot be in the future',
      );
    }

    const record = this.recordsRepository.create({
      bookingId: booking.id,
      petId: booking.petId,
      veterinarianId,
      diagnosis: dto.diagnosis.trim(),
      treatment: dto.treatment.trim(),
      prescription: dto.prescription?.trim() || null,
      followUpAdvice: dto.followUpAdvice?.trim() || null,
      examinationDate: dto.examinationDate,
    });

    try {
      return await this.recordsRepository.save(record);
    } catch (error) {
      // The database unique index also protects against duplicate
      // records created by simultaneous requests.
      if (
        error instanceof Error &&
        error.message.toLowerCase().includes('unique')
      ) {
        throw new ConflictException(
          'A medical record already exists for this booking',
        );
      }

      throw error;
    }
  }

  async findAllByPetForOwner(
    petId: number,
    ownerId: number,
  ): Promise<MedicalRecord[]> {
    const pet = await this.petsRepository.findOne({
      where: {
        id: petId,
        ownerId,
      },
    });

    if (!pet) {
      throw new NotFoundException('Pet not found');
    }

    const records = await this.recordsRepository.find({
      where: { petId },
      relations: {
        veterinarian: true,
      },
      order: {
        examinationDate: 'DESC',
        createdAt: 'DESC',
      },
    });

    // Never expose the veterinarian's password through a relation.
    return records.map((record) => ({
      ...record,
      veterinarian: {
        id: record.veterinarian.id,
        fullName: record.veterinarian.fullName,
      } as User,
    }));
  }

  async findAllByVeterinarian(
    veterinarianId: number,
  ): Promise<MedicalRecord[]> {
    return this.recordsRepository.find({
      where: { veterinarianId },
      relations: {
        pet: true,
        booking: true,
      },
      order: {
        examinationDate: 'DESC',
        createdAt: 'DESC',
      },
    });
  }
}
