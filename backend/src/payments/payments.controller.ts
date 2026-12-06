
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

import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { SimulatePaymentDto } from './dto/simulate-payment.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('payments')
@UseGuards(AuthGuard, RolesGuard)
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
  ) {}

  private getUserId(request: Request): number {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException(
        'Please log in first',
      );
    }

    return userId;
  }

  // Pet owner: create a payment for a booking
  @Post()
  @Roles(UserRole.PET_OWNER)
  create(
    @Req() request: Request,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentsService.create(
      this.getUserId(request),
      dto,
    );
  }

  // Pet owner: simulate payment result during development
  @Patch(':id/simulate')
  @Roles(UserRole.PET_OWNER)
  simulatePayment(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
    @Body() dto: SimulatePaymentDto,
  ) {
    return this.paymentsService.simulatePayment(
      this.getUserId(request),
      id,
      dto,
    );
  }

  // Pet owner: view own payment history
  @Get('my')
  @Roles(UserRole.PET_OWNER)
  findMyPayments(@Req() request: Request) {
    return this.paymentsService.findAllByOwner(
      this.getUserId(request),
    );
  }
}
