
import {
  IsInt,
  IsPositive,
  IsString,
  IsNotEmpty,
  Length,
  Matches,
} from 'class-validator';

export class CreatePaymentDto {
  @IsInt()
  @IsPositive()
  bookingId!: number;

  @IsString()
  @IsNotEmpty()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/)
  currency!: string;
}
