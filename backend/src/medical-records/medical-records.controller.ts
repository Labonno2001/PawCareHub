
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';

import { MedicalRecordsService } from './medical-records.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

interface AuthenticatedRequest extends Request {
  session: Request['session'] & {
    userId: number;
  };
}

@Controller('medical-records')
@UseGuards(AuthGuard, RolesGuard)
export class MedicalRecordsController {
  constructor(
    private readonly medicalRecordsService: MedicalRecordsService,
  ) {}

  @Post()
  @Roles(UserRole.VETERINARIAN)
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateMedicalRecordDto,
  ) {
    return this.medicalRecordsService.create(
      req.session.userId,
      dto,
    );
  }

  @Get('my')
  @Roles(UserRole.VETERINARIAN)
  findMyRecords(@Req() req: AuthenticatedRequest) {
    return this.medicalRecordsService.findAllByVeterinarian(
      req.session.userId,
    );
  }

  @Get('pet/:petId')
  @Roles(UserRole.PET_OWNER)
  findByPet(
    @Param('petId', ParseIntPipe) petId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.medicalRecordsService.findAllByPetForOwner(
      petId,
      req.session.userId,
    );
  }
}
