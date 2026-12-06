
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { RequestCancellationDto } from './dto/request-cancellation.dto';
import { ReviewCancellationDto } from './dto/review-cancellation.dto';
import { RequestRefundDto } from './dto/request-refund.dto';
import { ReviewRefundDto } from './dto/review-refund.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('bookings')
@UseGuards(AuthGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  private getUserId(request: Request): number {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Please log in first');
    }

    return userId;
  }

  // Pet owner: create a booking
  @Post()
  @Roles(UserRole.PET_OWNER)
  create(
    @Req() request: Request,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingsService.create(this.getUserId(request), dto);
  }

  // Pet owner: view own bookings
  @Get('my')
  @Roles(UserRole.PET_OWNER)
  findMyBookings(@Req() request: Request) {
    return this.bookingsService.findAllByOwner(this.getUserId(request));
  }

  // Provider: view own bookings
  @Get('provider')
  @Roles(UserRole.SERVICE_PROVIDER, UserRole.VETERINARIAN)
  findProviderBookings(@Req() request: Request) {
    return this.bookingsService.findAllByProvider(this.getUserId(request));
  }

  // Provider: confirm, reject or complete a booking
  @Patch(':id/status')
  @Roles(UserRole.SERVICE_PROVIDER, UserRole.VETERINARIAN)
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
    @Body() dto: UpdateBookingStatusDto,
  ) {
    return this.bookingsService.updateStatus(
      id,
      this.getUserId(request),
      dto.status,
    );
  }

  // Provider: request cancellation (does not cancel immediately)
  @Post(':id/cancellation-request')
  @Roles(UserRole.SERVICE_PROVIDER, UserRole.VETERINARIAN)
  requestCancellation(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
    @Body() dto: RequestCancellationDto,
  ) {
    return this.bookingsService.requestCancellation(
      id,
      this.getUserId(request),
      dto.reason,
    );
  }

  // Admin: list bookings and their cancellation/refund requests
  @Get('admin/all')
  @Roles(UserRole.ADMIN)
  findAllForAdmin() {
    return this.bookingsService.findAllForAdmin();
  }

  // Admin: approve or reject provider cancellation request
  @Patch(':id/cancellation-review')
  @Roles(UserRole.ADMIN)
  reviewCancellation(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
    @Body() dto: ReviewCancellationDto,
  ) {
    return this.bookingsService.reviewCancellation(
      id,
      this.getUserId(request),
      dto.decision,
      dto.note,
    );
  }

  // Pet owner: request refund for approved cancellation
  @Post(':id/refund-request')
  @Roles(UserRole.PET_OWNER)
  requestRefund(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
    @Body() dto: RequestRefundDto,
  ) {
    return this.bookingsService.requestRefund(
      id,
      this.getUserId(request),
      dto.reason,
    );
  }

  // Admin: approve or reject a refund request
  @Patch(':id/refund-review')
  @Roles(UserRole.ADMIN)
  reviewRefund(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
    @Body() dto: ReviewRefundDto,
  ) {
    return this.bookingsService.reviewRefund(
      id,
      this.getUserId(request),
      dto.decision,
      dto.note,
    );
  }

  // Admin: record a refund after the actual payment provider confirms it
  @Patch(':id/refund-process')
  @Roles(UserRole.ADMIN)
  processRefund(
    @Param('id', ParseIntPipe) id: number,
    @Body('transactionReference') transactionReference: string,
  ) {
    return this.bookingsService.processRefund(id, transactionReference);
  }
}
