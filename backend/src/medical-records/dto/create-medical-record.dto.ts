import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

import { Type } from 'class-transformer';

export class CreateMedicalRecordDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingId: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  diagnosis: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  treatment: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  prescription?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  followUpAdvice?: string;

  @IsDateString({ strict: true })
  examinationDate: string;
}