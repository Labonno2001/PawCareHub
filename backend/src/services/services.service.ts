
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Service } from './entities/service.entity';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

@Injectable()
export class ServicesService {
  constructor(
    @InjectRepository(Service)
    private readonly servicesRepository: Repository<Service>,
  ) {}

  // Create a service owned by the logged-in provider
  async create(
    providerId: number,
    dto: CreateServiceDto,
  ): Promise<Service> {
    const service = this.servicesRepository.create({
      name: dto.name,
      category: dto.category,
      description: dto.description,
      price: dto.price,
      durationMinutes: dto.durationMinutes,
      providerId,
    });

    return this.servicesRepository.save(service);
  }

  // Public: return only active services
  async findAll(): Promise<Service[]> {
    return this.servicesRepository.find({
      where: { isActive: true },
      order: { createdAt: 'DESC' },
    });
  }

  // Provider: return all services belonging to that provider
  async findAllByProvider(providerId: number): Promise<Service[]> {
    return this.servicesRepository.find({
      where: { providerId },
      order: { createdAt: 'DESC' },
    });
  }

  // Public: find one active service
  async findOne(id: number): Promise<Service> {
    const service = await this.servicesRepository.findOne({
      where: {
        id,
        isActive: true,
      },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    return service;
  }

  // Provider: update or reactivate only a service they own
  async update(
    id: number,
    providerId: number,
    dto: UpdateServiceDto,
  ): Promise<Service> {
    const service = await this.servicesRepository.findOne({
      where: {
        id,
        providerId,
      },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    Object.assign(service, dto);

    return this.servicesRepository.save(service);
  }

  // Provider: deactivate only a service they own
  async remove(
    id: number,
    providerId: number,
  ): Promise<void> {
    const service = await this.servicesRepository.findOne({
      where: {
        id,
        providerId,
        isActive: true,
      },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    service.isActive = false;

    await this.servicesRepository.save(service);
  }
}
