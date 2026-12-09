import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RejectTransactionDto {
  @ApiProperty({ minLength: 3, maxLength: 255, example: 'Justificatif manquant' })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString({ message: 'reason est obligatoire pour rejeter une transaction.' })
  @Length(3, 255, { message: 'reason doit contenir entre 3 et 255 caractères.' })
  reason!: string;
}
