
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

import { PetsService } from './pets.service';
import { CreatePetDto } from './dto/create-pet.dto';
import { UpdatePetDto } from './dto/update-pet.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('pets')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.PET_OWNER)
export class PetsController {
  constructor(private readonly petsService: PetsService) {}

  // Get the authenticated owner's ID from the session
  private getOwnerId(request: Request): number {
    const ownerId = request.session.userId;

    if (!ownerId) {
      throw new UnauthorizedException('Please log in first');
    }

    return ownerId;
  }

  // Create a new pet
  @Post()
  async create(
    @Body() dto: CreatePetDto,
    @Req() request: Request,
  ) {
    const ownerId = this.getOwnerId(request);

    return this.petsService.create(ownerId, dto);
  }

  // Get all pets belonging to the authenticated owner
  @Get()
  async findAll(@Req() request: Request) {
    const ownerId = this.getOwnerId(request);

    return this.petsService.findAllByOwner(ownerId);
  }

  // Get one pet belonging to the authenticated owner
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
  ) {
    const ownerId = this.getOwnerId(request);

    return this.petsService.findOne(id, ownerId);
  }

  // Update a pet belonging to the authenticated owner
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePetDto,
    @Req() request: Request,
  ) {
    const ownerId = this.getOwnerId(request);

    return this.petsService.update(id, ownerId, dto);
  }

  // Delete a pet belonging to the authenticated owner
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
  ) {
    const ownerId = this.getOwnerId(request);

    await this.petsService.remove(id, ownerId);

    return {
      message: 'Pet deleted successfully',
    };
  }
}
 