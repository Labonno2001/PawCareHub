
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';

import { ServicesService } from './services.service';
import { Service, ServiceCategory } from './entities/service.entity';
import { UserRole } from '../users/entities/user.entity';

describe('ServicesService', () => {
  let service: ServicesService;
  let repository: jest.Mocked<Repository<Service>>;

  const mockService: Service = {
    id: 1,
    name: 'Pet Grooming',
    category: ServiceCategory.GROOMING,
    description: 'Professional pet grooming',
    price: 500,
    durationMinutes: 60,
    isActive: true,
    providerId: 10,
    provider: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicesService,
        {
          provide: getRepositoryToken(Service),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            findOne: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ServicesService>(ServicesService);
    repository = module.get(getRepositoryToken(Service));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create provider submissions without a price and keep them inactive', async () => {
    const dto = {
      name: 'Pet Grooming',
      category: ServiceCategory.GROOMING,
      description: 'Professional pet grooming',
      durationMinutes: 60,
      advanceAmount: 300,
    };
    const pending = { ...mockService, price: 0, advanceAmount: 300, isActive: false };
    repository.create.mockReturnValue(pending);
    repository.save.mockResolvedValue(pending);

    const result = await service.create(10, dto);

    expect(repository.create).toHaveBeenCalledWith({
      name: dto.name,
      category: dto.category,
      description: dto.description,
      price: 0,
      advanceAmount: 300,
      durationMinutes: dto.durationMinutes,
      providerId: 10,
      isActive: false,
    });
    expect(result.isActive).toBe(false);
    expect(result.price).toBe(0);
  });

  it('should allow an administrator to create a priced active service', async () => {
    const dto = {
      name: 'Pet Grooming',
      category: ServiceCategory.GROOMING,
      description: 'Professional pet grooming',
      durationMinutes: 60,
      price: 500,
    };
    repository.create.mockReturnValue(mockService);
    repository.save.mockResolvedValue(mockService);
    await service.create(1, dto, UserRole.ADMIN);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({
      price: 500,
      isActive: true,
      providerId: 1,
    }));
  });

  it('should return only active public services', async () => {
    repository.find.mockResolvedValue([mockService]);

    const result = await service.findAll();

    expect(repository.find).toHaveBeenCalledWith({
      where: { isActive: true },
      order: { createdAt: 'DESC' },
    });
    expect(result).toEqual([mockService]);
  });

  it('should return services belonging to a specific provider', async () => {
    repository.find.mockResolvedValue([mockService]);

    const result = await service.findAllByProvider(10);

    expect(repository.find).toHaveBeenCalledWith({
      where: { providerId: 10 },
      order: { createdAt: 'DESC' },
    });
    expect(result).toEqual([mockService]);
  });

  it('should find an active service by ID', async () => {
    repository.findOne.mockResolvedValue(mockService);

    const result = await service.findOne(1);

    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 1, isActive: true },
    });
    expect(result).toEqual(mockService);
  });

  it('should throw NotFoundException when an active service is not found', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should reject provider attempts to change the official price', async () => {
    repository.findOne.mockResolvedValue({ ...mockService });
    await expect(service.update(1, 10, { price: 700 })).rejects.toThrow(ForbiddenException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should allow administrators to change the official price', async () => {
    repository.findOne.mockResolvedValue({ ...mockService });
    repository.save.mockImplementation(async (value) => value as Service);
    const result = await service.update(1, 1, { price: 700 }, true);
    expect(result.price).toBe(700);
  });

  it('should reject advance amounts above the official price', async () => {
    repository.findOne.mockResolvedValue({ ...mockService });
    await expect(service.update(1, 10, { advanceAmount: 900 })).rejects.toThrow(ForbiddenException);
  });

  it('should prevent a provider from updating another provider service', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(
      service.update(1, 20, { price: 700 }),
    ).rejects.toThrow(NotFoundException);

    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should deactivate a service owned by the provider', async () => {
    const serviceToDeactivate = { ...mockService };

    repository.findOne.mockResolvedValue(serviceToDeactivate);
    repository.save.mockImplementation(
      async (savedService) => savedService as Service,
    );

    await service.remove(1, 10);

    expect(serviceToDeactivate.isActive).toBe(false);
    expect(repository.save).toHaveBeenCalledWith(serviceToDeactivate);
  });

  it('should prevent a provider from deleting another provider service', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(service.remove(1, 20)).rejects.toThrow(
      NotFoundException,
    );

    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should allow a provider to reactivate a deactivated service', async () => {
    const inactiveService = {
      ...mockService,
      isActive: false,
    };

    const reactivatedService = {
      ...inactiveService,
      isActive: true,
    };

    repository.findOne.mockResolvedValue(inactiveService);
    repository.save.mockResolvedValue(reactivatedService);

    const result = await service.update(1, 10, {
      isActive: true,
    });

    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 1, providerId: 10 },
    });
    expect(result.isActive).toBe(true);
  });
});
