import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BeneficiaryChannel } from '../beneficiary.enums';

const trimToUndefined = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

export class CreateBeneficiaryDto {
  @ApiProperty({ minLength: 2, maxLength: 100, example: 'Awa Ndiaye' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'name doit être une chaîne de caractères.' })
  @Length(2, 100, { message: 'name doit contenir entre 2 et 100 caractères.' })
  name!: string;

  @ApiProperty({ enum: BeneficiaryChannel })
  @IsEnum(BeneficiaryChannel, { message: 'channel doit valoir MOBILE_MONEY, BANK, WALLET ou CASH.' })
  channel!: BeneficiaryChannel;

  @ApiProperty({ minLength: 3, maxLength: 64, example: '+237 6 99 12 34 56' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'accountNumber doit être une chaîne de caractères.' })
  @Length(3, 64, { message: 'accountNumber doit contenir entre 3 et 64 caractères.' })
  accountNumber!: string;

  @ApiPropertyOptional({ maxLength: 80, example: 'Orange Money' })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'provider doit être une chaîne de caractères.' })
  @MaxLength(80, { message: 'provider ne peut pas dépasser 80 caractères.' })
  provider?: string;

  @ApiPropertyOptional({ minLength: 2, maxLength: 2, example: 'CM' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toUpperCase();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsString({ message: 'country doit être un code ISO sur 2 lettres.' })
  @Matches(/^[A-Z]{2}$/, { message: 'country doit contenir exactement 2 lettres majuscules (ex. CM).' })
  country?: string;

  @ApiPropertyOptional({ maxLength: 120, example: 'awa@example.cm' })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsEmail({}, { message: 'email doit être une adresse e-mail valide.' })
  @MaxLength(120, { message: 'email ne peut pas dépasser 120 caractères.' })
  email?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'notes doit être une chaîne de caractères.' })
  @MaxLength(255, { message: 'notes ne peut pas dépasser 255 caractères.' })
  notes?: string;
}
