
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';

import {
  User,
  UserRole,
  ProviderApplicationStatus,
} from './entities/user.entity';

import { ProviderApplication } from './entities/provider-application.entity';

import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { CreateProviderApplicationDto } from './dto/create-provider-application.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,

    @InjectRepository(ProviderApplication)
    private readonly providerApplicationsRepository: Repository<ProviderApplication>,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email: email.toLowerCase().trim() },
    });
  }

  async findById(id: number): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { id },
    });
  }

  async register(dto: RegisterUserDto): Promise<User> {
    const email = dto.email.toLowerCase().trim();
    const existingUser = await this.findByEmail(email);

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

    const user = this.usersRepository.create({
      email,
      password: hashedPassword,
      fullName: dto.fullName.trim(),
      phone: dto.phone.trim(),
      role: UserRole.PET_OWNER,
      providerApplicationStatus: ProviderApplicationStatus.NOT_APPLIED,
    });

    return this.usersRepository.save(user);
  }

  async validateLogin(dto: LoginUserDto): Promise<User> {
    const user = await this.findByEmail(dto.email);

    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('This account is inactive');
    }

    return user;
  }

  async submitProviderApplication(
    userId: number,
    dto: CreateProviderApplicationDto,
  ): Promise<ProviderApplication> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const applications = manager.getRepository(ProviderApplication);

      const user = await users.findOne({
        where: { id: userId },
      });

      if (!user || !user.isActive) {
        throw new NotFoundException('User account not found');
      }

      if (user.role !== UserRole.PET_OWNER) {
        throw new ForbiddenException(
          'Only pet owners can apply to become service providers',
        );
      }

      if (
        user.providerApplicationStatus === ProviderApplicationStatus.PENDING ||
        user.providerApplicationStatus === ProviderApplicationStatus.APPROVED
      ) {
        throw new ConflictException(
          'You already have an active provider application',
        );
      }

      const application = applications.create({
        userId,
        businessName: dto.businessName.trim(),
        serviceCategory: dto.serviceCategory,
        businessAddress: dto.businessAddress.trim(),
        businessDescription: dto.businessDescription.trim(),
        status: ProviderApplicationStatus.PENDING,
      });

      user.providerApplicationStatus = ProviderApplicationStatus.PENDING;

      await users.save(user);
      return applications.save(application);
    });
  }

  // Legacy method retained for existing tests and compatibility.
  async applyForProvider(userId: number): Promise<User> {
    const user = await this.findById(userId);

    if (!user || !user.isActive) {
      throw new NotFoundException('User account not found');
    }

    if (user.role !== UserRole.PET_OWNER) {
      throw new ForbiddenException(
        'Only pet owners can apply to become service providers',
      );
    }

    if (
      user.providerApplicationStatus === ProviderApplicationStatus.PENDING
    ) {
      throw new ConflictException(
        'Your provider application is already pending',
      );
    }

    if (
      user.providerApplicationStatus === ProviderApplicationStatus.APPROVED
    ) {
      throw new ConflictException(
        'Your provider application has already been approved',
      );
    }

    user.providerApplicationStatus = ProviderApplicationStatus.PENDING;

    return this.usersRepository.save(user);
  }

  async findPendingProviderApplications(): Promise<ProviderApplication[]> {
    return this.providerApplicationsRepository.find({
      where: {
        status: ProviderApplicationStatus.PENDING,
      },
      relations: {
        user: true,
      },
      order: {
        createdAt: 'ASC',
      },
    });
  }

  // Admin approves an application using its application ID.
  async approveProviderApplication(
    applicationId: number,
    adminId: number,
  ): Promise<User> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const applications = manager.getRepository(ProviderApplication);

      const application = await applications.findOne({
        where: { id: applicationId },
      });

      if (!application) {
        throw new NotFoundException('Provider application not found');
      }

      if (application.userId === adminId) {
        throw new ForbiddenException(
          'Administrators cannot approve their own applications',
        );
      }

      if (application.status !== ProviderApplicationStatus.PENDING) {
        throw new ConflictException(
          'This provider application is no longer pending',
        );
      }

      const user = await users.findOne({
        where: { id: application.userId },
      });

      if (!user || !user.isActive) {
        throw new NotFoundException('Applicant account not found or inactive');
      }

      if (
        user.role !== UserRole.PET_OWNER ||
        user.providerApplicationStatus !== ProviderApplicationStatus.PENDING
      ) {
        throw new ConflictException(
          'Applicant does not have a valid pending provider application',
        );
      }

      application.status = ProviderApplicationStatus.APPROVED;
      application.reviewedBy = adminId;
      application.reviewedAt = new Date();

      user.providerApplicationStatus = ProviderApplicationStatus.APPROVED;
      user.role = UserRole.SERVICE_PROVIDER;

      await applications.save(application);
      return users.save(user);
    });
  }

  // Admin rejects an application using its application ID.
  async rejectProviderApplication(
    applicationId: number,
    adminId: number,
  ): Promise<User> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const applications = manager.getRepository(ProviderApplication);

      const application = await applications.findOne({
        where: { id: applicationId },
      });

      if (!application) {
        throw new NotFoundException('Provider application not found');
      }

      if (application.userId === adminId) {
        throw new ForbiddenException(
          'Administrators cannot reject their own applications',
        );
      }

      if (application.status !== ProviderApplicationStatus.PENDING) {
        throw new ConflictException(
          'This provider application is no longer pending',
        );
      }

      const user = await users.findOne({
        where: { id: application.userId },
      });

      if (!user || !user.isActive) {
        throw new NotFoundException('Applicant account not found or inactive');
      }

      if (
        user.role !== UserRole.PET_OWNER ||
        user.providerApplicationStatus !== ProviderApplicationStatus.PENDING
      ) {
        throw new ConflictException(
          'Applicant does not have a valid pending provider application',
        );
      }

      application.status = ProviderApplicationStatus.REJECTED;
      application.reviewedBy = adminId;
      application.reviewedAt = new Date();

      user.providerApplicationStatus = ProviderApplicationStatus.REJECTED;

      await applications.save(application);
      return users.save(user);
    });
  }
}
