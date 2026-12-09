import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RejectTransactionDto {
  @ApiProperty({ minLength: 3, maxLength: 255, example: 'Missing supporting document' })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString({ message: 'reason is required to reject a transaction.' })
  @Length(3, 255, { message: 'reason must contain between 3 and 255 characters.' })
  reason!: string;
}
