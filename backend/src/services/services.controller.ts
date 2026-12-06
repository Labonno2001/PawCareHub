
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  private getProviderId(request: Request): number {
    const providerId = request.session.userId;

    if (!providerId) {
      throw new UnauthorizedException('Please log in first');
    }

    return providerId;
  }

  // Public: list active services
  @Get()
  findAll() {
    return this.servicesService.findAll();
  }

  // Provider: list services owned by the logged-in provider
  // Keep this route above @Get(':id')
  @Get('provider/mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SERVICE_PROVIDER)
  findMine(@Req() request: Request) {
    return this.servicesService.findAllByProvider(
      this.getProviderId(request),
    );
  }

  // Public: view one active service
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.servicesService.findOne(id);
  }

  // Provider: create a service
  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SERVICE_PROVIDER)
  create(
    @Body() dto: CreateServiceDto,
    @Req() request: Request,
  ) {
    return this.servicesService.create(
      this.getProviderId(request),
      dto,
    );
  }

  // Provider: update an owned service
  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SERVICE_PROVIDER)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateServiceDto,
    @Req() request: Request,
  ) {
    return this.servicesService.update(
      id,
      this.getProviderId(request),
      dto,
    );
  }

  // Provider: deactivate an owned service
  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SERVICE_PROVIDER)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
  ) {
    await this.servicesService.remove(
      id,
      this.getProviderId(request),
    );

    return { message: 'Service deactivated successfully' };
  }
}
