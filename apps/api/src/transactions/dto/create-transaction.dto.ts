import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Currency, TransactionType } from '../transaction.enums';

/** 12 chiffres avant la virgule, 2 après : la colonne est un numeric(18,2). */
const AMOUNT_PATTERN = /^\d{1,12}(\.\d{1,2})?$/;
/** Refuse 0, 0.0 et 0.00 : le montant doit être strictement positif. */
const NON_ZERO_PATTERN = /^(?!0+(?:\.0{1,2})?$).+/;

export class CreateTransactionDto {
  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType, { message: 'type must be DEPOSIT, WITHDRAWAL, or TRANSFER.' })
  type!: TransactionType;

  @ApiProperty({ example: '15000.50', description: 'Decimal amount string with up to 12 integer digits and 2 decimal places.' })
  @IsString({ message: 'amount must be a decimal string.' })
  @Matches(AMOUNT_PATTERN, { message: 'amount must have up to 12 integer digits and 2 decimal places, without a thousands separator.' })
  @Matches(NON_ZERO_PATTERN, { message: 'amount must be greater than zero.' })
  amount!: string;

  @ApiProperty({ enum: Currency })
  @IsEnum(Currency, { message: 'currency must be XAF, XOF, EUR, or USD.' })
  currency!: Currency;

  @ApiPropertyOptional({ format: 'uuid', description: 'ID of a saved beneficiary.' })
  @IsOptional()
  @IsUUID('all', { message: 'beneficiaryId must be a valid UUID.' })
  beneficiaryId?: string;

  @ApiPropertyOptional({ minLength: 2, maxLength: 100, example: 'Orange Money' })
  @ValidateIf((object: CreateTransactionDto) => !object.beneficiaryId || object.counterparty !== undefined)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'counterparty must be a string.' })
  @Length(2, 100, { message: 'counterparty must contain between 2 and 100 characters.' })
  counterparty?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  // Une description vide ou blanche est stockée NULL plutôt que de créer un troisième état.
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsString({ message: 'description must be a string.' })
  @MaxLength(255, { message: 'description cannot exceed 255 characters.' })
  description?: string;
}
