import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsOptional, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BeneficiaryChannel } from '../beneficiary.enums';

const trimToNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export class UpdateBeneficiaryDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 100 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'name doit être une chaîne de caractères.' })
  @Length(2, 100, { message: 'name doit contenir entre 2 et 100 caractères.' })
  name?: string;

  @ApiPropertyOptional({ enum: BeneficiaryChannel })
  @IsOptional()
  @IsEnum(BeneficiaryChannel, { message: 'channel doit valoir MOBILE_MONEY, BANK, WALLET ou CASH.' })
  channel?: BeneficiaryChannel;

  @ApiPropertyOptional({ minLength: 3, maxLength: 64 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'accountNumber doit être une chaîne de caractères.' })
  @Length(3, 64, { message: 'accountNumber doit contenir entre 3 et 64 caractères.' })
  accountNumber?: string;

  @ApiPropertyOptional({ maxLength: 80, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString({ message: 'provider doit être une chaîne de caractères.' })
  @MaxLength(80, { message: 'provider ne peut pas dépasser 80 caractères.' })
  provider?: string | null;

  @ApiPropertyOptional({ minLength: 2, maxLength: 2, nullable: true })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toUpperCase();
    return trimmed.length > 0 ? trimmed : null;
  })
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString({ message: 'country doit être un code ISO sur 2 lettres.' })
  @Matches(/^[A-Z]{2}$/, { message: 'country doit contenir exactement 2 lettres majuscules (ex. CM).' })
  country?: string | null;

  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsEmail({}, { message: 'email doit être une adresse e-mail valide.' })
  @MaxLength(120, { message: 'email ne peut pas dépasser 120 caractères.' })
  email?: string | null;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString({ message: 'notes doit être une chaîne de caractères.' })
  @MaxLength(255, { message: 'notes ne peut pas dépasser 255 caractères.' })
  notes?: string | null;
}
