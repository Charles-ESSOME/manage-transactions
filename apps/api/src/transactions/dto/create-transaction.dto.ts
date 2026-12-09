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
  @IsEnum(TransactionType, { message: 'type doit valoir DEPOSIT, WITHDRAWAL ou TRANSFER.' })
  type!: TransactionType;

  @ApiProperty({ example: '15000.50', description: 'Montant en chaîne décimale : jusqu’à 12 chiffres et 2 décimales.' })
  @IsString({ message: 'amount doit être une chaîne décimale.' })
  @Matches(AMOUNT_PATTERN, { message: 'amount accepte jusqu’à 12 chiffres et 2 décimales, sans séparateur de milliers.' })
  @Matches(NON_ZERO_PATTERN, { message: 'amount doit être strictement supérieur à zéro.' })
  amount!: string;

  @ApiProperty({ enum: Currency })
  @IsEnum(Currency, { message: 'currency doit valoir XAF, XOF, EUR ou USD.' })
  currency!: Currency;

  @ApiPropertyOptional({ format: 'uuid', description: 'Identifiant d’un bénéficiaire enregistré.' })
  @IsOptional()
  @IsUUID('all', { message: 'beneficiaryId doit être un UUID valide.' })
  beneficiaryId?: string;

  @ApiPropertyOptional({ minLength: 2, maxLength: 100, example: 'Orange Money' })
  @ValidateIf((object: CreateTransactionDto) => !object.beneficiaryId || object.counterparty !== undefined)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'counterparty doit être une chaîne de caractères.' })
  @Length(2, 100, { message: 'counterparty doit contenir entre 2 et 100 caractères.' })
  counterparty?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  // Une description vide ou blanche est stockée NULL plutôt que de créer un troisième état.
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsString({ message: 'description doit être une chaîne de caractères.' })
  @MaxLength(255, { message: 'description ne peut pas dépasser 255 caractères.' })
  description?: string;
}
