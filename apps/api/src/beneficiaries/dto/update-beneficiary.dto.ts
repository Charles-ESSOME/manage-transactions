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
  @IsString({ message: 'name must be a string.' })
  @Length(2, 100, { message: 'name must contain between 2 and 100 characters.' })
  name?: string;

  @ApiPropertyOptional({ enum: BeneficiaryChannel })
  @IsOptional()
  @IsEnum(BeneficiaryChannel, { message: 'channel must be MOBILE_MONEY, BANK, WALLET, or CASH.' })
  channel?: BeneficiaryChannel;

  @ApiPropertyOptional({ minLength: 3, maxLength: 64 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'accountNumber must be a string.' })
  @Length(3, 64, { message: 'accountNumber must contain between 3 and 64 characters.' })
  accountNumber?: string;

  @ApiPropertyOptional({ maxLength: 80, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString({ message: 'provider must be a string.' })
  @MaxLength(80, { message: 'provider cannot exceed 80 characters.' })
  provider?: string | null;

  @ApiPropertyOptional({ minLength: 2, maxLength: 2, nullable: true })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toUpperCase();
    return trimmed.length > 0 ? trimmed : null;
  })
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString({ message: 'country must be a 2-letter ISO code.' })
  @Matches(/^[A-Z]{2}$/, { message: 'country must contain exactly 2 uppercase letters (e.g. CM).' })
  country?: string | null;

  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsEmail({}, { message: 'email must be a valid email address.' })
  @MaxLength(120, { message: 'email cannot exceed 120 characters.' })
  email?: string | null;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString({ message: 'notes must be a string.' })
  @MaxLength(255, { message: 'notes cannot exceed 255 characters.' })
  notes?: string | null;
}
