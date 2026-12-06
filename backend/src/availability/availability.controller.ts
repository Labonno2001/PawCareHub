
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';

import type { Request } from 'express';

import { AvailabilityService } from './availability.service';

import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';
import { AvailabilityQueryDto } from './dto/availability-query.dto';

import { CreateAvailabilityExceptionDto } from './dto/create-availability-exception.dto';
import { UpdateAvailabilityExceptionDto } from './dto/update-availability-exception.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('availability')
@UseGuards(AuthGuard, RolesGuard)
export class AvailabilityController {
  constructor(
    private readonly availabilityService: AvailabilityService,
  ) {}

  // CREATE WEEKLY SCHEDULE
  @Post('schedule')
  @Roles(UserRole.VETERINARIAN, UserRole.SERVICE_PROVIDER)
  async createSchedule(
    @Req() request: Request,
    @Body() dto: CreateAvailabilityDto,
  ) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return this.availabilityService.createSchedule(userId, dto);
  }

  // GET MY WEEKLY SCHEDULE
  @Get('my-schedule')
  @Roles(UserRole.VETERINARIAN, UserRole.SERVICE_PROVIDER)
  async findMySchedule(@Req() request: Request) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return this.availabilityService.findMySchedule(userId);
  }

  // UPDATE WEEKLY SCHEDULE
  @Patch('schedule/:id')
  @Roles(UserRole.VETERINARIAN, UserRole.SERVICE_PROVIDER)
  async updateSchedule(
    @Req() request: Request,
    @Param('id', ParseIntPipe) scheduleId: number,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return this.availabilityService.updateSchedule(
      userId,
      scheduleId,
      dto,
    );
  }

  // DELETE WEEKLY SCHEDULE
  @Delete('schedule/:id')
  @Roles(UserRole.VETERINARIAN, UserRole.SERVICE_PROVIDER)
  async deleteSchedule(
    @Req() request: Request,
    @Param('id', ParseIntPipe) scheduleId: number,
  ) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return this.availabilityService.deleteSchedule(
      userId,
      scheduleId,
    );
  }

  // CREATE DATE-SPECIFIC EXCEPTION
  @Post('exceptions')
  @Roles(UserRole.VETERINARIAN, UserRole.SERVICE_PROVIDER)
  async createException(
    @Req() request: Request,
    @Body() dto: CreateAvailabilityExceptionDto,
  ) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return this.availabilityService.createException(userId, dto);
  }

  // GET MY DATE-SPECIFIC EXCEPTIONS
  @Get('my-exceptions')
  @Roles(UserRole.VETERINARIAN, UserRole.SERVICE_PROVIDER)
  async findMyExceptions(@Req() request: Request) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return this.availabilityService.findMyExceptions(userId);
  }

  // UPDATE DATE-SPECIFIC EXCEPTION
  @Patch('exceptions/:id')
  @Roles(UserRole.VETERINARIAN, UserRole.SERVICE_PROVIDER)
  async updateException(
    @Req() request: Request,
    @Param('id', ParseIntPipe) exceptionId: number,
    @Body() dto: UpdateAvailabilityExceptionDto,
  ) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return this.availabilityService.updateException(
      userId,
      exceptionId,
      dto,
    );
  }

  // DELETE DATE-SPECIFIC EXCEPTION
  @Delete('exceptions/:id')
  @Roles(UserRole.VETERINARIAN, UserRole.SERVICE_PROVIDER)
  async deleteException(
    @Req() request: Request,
    @Param('id', ParseIntPipe) exceptionId: number,
  ) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return this.availabilityService.deleteException(
      userId,
      exceptionId,
    );
  }

  // GET AVAILABLE SLOTS
  @Get('slots')
  @Roles(UserRole.PET_OWNER)
  async getAvailableSlots(
    @Query() query: AvailabilityQueryDto,
  ) {
    return this.availabilityService.getAvailableSlots(
      query.serviceId,
      query.date,
    );
  }
}
