
import { IsEnum } from 'class-validator';

export enum SimulatedPaymentResult {
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
}

export class SimulatePaymentDto {
  @IsEnum(SimulatedPaymentResult)
  result!: SimulatedPaymentResult;
}
