
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Pet, WeightUnit } from './entities/pet.entity';
import { CreatePetDto } from './dto/create-pet.dto';

@Injectable()
export class PetsService {
  constructor(
    @InjectRepository(Pet)
    private readonly petsRepository: Repository<Pet>,
  ) {}

  private validateWeight(
    weight: number | null | undefined,
    unit: WeightUnit,
  ): void {
    if (weight === null || weight === undefined) {
      return;
    }

    const maxWeight =
      unit === WeightUnit.GRAMS ? 500000 : 500;

    if (weight < 0.01 || weight > maxWeight) {
      throw new BadRequestException(
        `Weight must be between 0.01 and ${maxWeight} ${unit}.`,
      );
    }
  }

  async create(ownerId: number, dto: CreatePetDto): Promise<Pet> {
    const weightUnit = dto.weightUnit ?? WeightUnit.KILOGRAMS;

    this.validateWeight(dto.weight, weightUnit);

    const pet = this.petsRepository.create({
      ...dto,
      weightUnit,
      ownerId,
    });

    return this.petsRepository.save(pet);
  }

  async findAllByOwner(ownerId: number): Promise<Pet[]> {
    return this.petsRepository.find({
      where: { ownerId },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: number, ownerId: number): Promise<Pet> {
    const pet = await this.petsRepository.findOne({
      where: { id, ownerId },
    });

    if (!pet) {
      throw new NotFoundException('Pet not found');
    }

    return pet;
  }

  async update(
    id: number,
    ownerId: number,
    dto: Partial<CreatePetDto>,
  ): Promise<Pet> {
    const pet = await this.findOne(id, ownerId);

    const effectiveWeight =
      dto.weight !== undefined ? dto.weight : pet.weight;

    const effectiveUnit =
      dto.weightUnit ?? pet.weightUnit;

    this.validateWeight(effectiveWeight, effectiveUnit);

    Object.assign(pet, dto);

    return this.petsRepository.save(pet);
  }

  async remove(id: number, ownerId: number): Promise<void> {
    const pet = await this.findOne(id, ownerId);

    await this.petsRepository.remove(pet);
  }
}
