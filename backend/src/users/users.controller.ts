
import {
  Body,
  Controller,
  Post,
  Get,
  Patch,
  Param,
  ParseIntPipe,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { UsersService } from './users.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { CreateProviderApplicationDto } from './dto/create-provider-application.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from './entities/user.entity';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post('register')
  async register(@Body() dto: RegisterUserDto) {
    const user = await this.usersService.register(dto);

    return {
      message: 'Registration successful',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        providerApplicationStatus: user.providerApplicationStatus,
      },
    };
  }

  @Post('login')
  async login(
    @Body() dto: LoginUserDto,
    @Req() request: Request,
  ) {
    const user = await this.usersService.validateLogin(dto);

    await new Promise<void>((resolve, reject) => {
      request.session.regenerate((error) => {
        if (error) {
          reject(
            new InternalServerErrorException('Could not create session'),
          );
        } else {
          resolve();
        }
      });
    });

    request.session.userId = user.id;

    await new Promise<void>((resolve, reject) => {
      request.session.save((error) => {
        if (error) {
          reject(
            new InternalServerErrorException('Could not save session'),
          );
        } else {
          resolve();
        }
      });
    });

    return {
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        providerApplicationStatus: user.providerApplicationStatus,
      },
    };
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.PET_OWNER)
  @Post('provider-application')
  async submitProviderApplication(
    @Req() request: Request,
    @Body() dto: CreateProviderApplicationDto,
  ) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    const application =
      await this.usersService.submitProviderApplication(userId, dto);

    return {
      message: 'Provider application submitted successfully',
      application: {
        id: application.id,
        businessName: application.businessName,
        serviceCategory: application.serviceCategory,
        businessAddress: application.businessAddress,
        businessDescription: application.businessDescription,
        status: application.status,
        createdAt: application.createdAt,
      },
    };
  }

  // Admin: list pending provider applications
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/provider-applications')
  async getPendingProviderApplications() {
    const applications =
      await this.usersService.findPendingProviderApplications();

    return {
      applications: applications.map((application) => ({
        id: application.id,
        businessName: application.businessName,
        serviceCategory: application.serviceCategory,
        businessAddress: application.businessAddress,
        businessDescription: application.businessDescription,
        status: application.status,
        createdAt: application.createdAt,
        applicant: application.user
          ? {
              id: application.user.id,
              fullName: application.user.fullName,
              email: application.user.email,
              phone: application.user.phone,
            }
          : null,
      })),
    };
  }

  // Admin: approve a provider application
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/provider-applications/:id/approve')
  async approveProviderApplication(
    @Param('id', ParseIntPipe) applicationId: number,
    @Req() request: Request,
  ) {
    const adminId = request.session.userId;

    if (!adminId) {
      throw new UnauthorizedException('Please log in first');
    }

    const user = await this.usersService.approveProviderApplication(
      applicationId,
      adminId,
    );

    return {
      message: 'Provider application approved successfully',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        providerApplicationStatus: user.providerApplicationStatus,
      },
    };
  }

  // Admin: reject a provider application
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/provider-applications/:id/reject')
  async rejectProviderApplication(
    @Param('id', ParseIntPipe) applicationId: number,
    @Req() request: Request,
  ) {
    const adminId = request.session.userId;

    if (!adminId) {
      throw new UnauthorizedException('Please log in first');
    }

    const user = await this.usersService.rejectProviderApplication(
      applicationId,
      adminId,
    );

    return {
      message: 'Provider application rejected successfully',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        providerApplicationStatus: user.providerApplicationStatus,
      },
    };
  }

  @UseGuards(AuthGuard)
  @Get('me')
  async getCurrentUser(@Req() request: Request) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    const user = await this.usersService.findById(userId);

    if (!user || !user.isActive) {
      await new Promise<void>((resolve) => {
        request.session.destroy(() => resolve());
      });

      throw new UnauthorizedException('Session is no longer valid');
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        providerApplicationStatus: user.providerApplicationStatus,
      },
    };
  }

  @Post('logout')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!request.session.userId) {
      throw new UnauthorizedException('You are not logged in');
    }

    await new Promise<void>((resolve, reject) => {
      request.session.destroy((error) => {
        if (error) {
          reject(
            new InternalServerErrorException('Could not end session'),
          );
        } else {
          resolve();
        }
      });
    });

    response.clearCookie('pawcarehub.sid', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
    });

    return {
      message: 'Logout successful',
    };
  }
}
