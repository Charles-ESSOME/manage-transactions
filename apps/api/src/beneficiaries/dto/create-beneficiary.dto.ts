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
  @IsString({ message: 'name must be a string.' })
  @Length(2, 100, { message: 'name must contain between 2 and 100 characters.' })
  name!: string;

  @ApiProperty({ enum: BeneficiaryChannel })
  @IsEnum(BeneficiaryChannel, { message: 'channel must be MOBILE_MONEY, BANK, WALLET, or CASH.' })
  channel!: BeneficiaryChannel;

  @ApiProperty({ minLength: 3, maxLength: 64, example: '+237 6 99 12 34 56' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'accountNumber must be a string.' })
  @Length(3, 64, { message: 'accountNumber must contain between 3 and 64 characters.' })
  accountNumber!: string;

  @ApiPropertyOptional({ maxLength: 80, example: 'Orange Money' })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'provider must be a string.' })
  @MaxLength(80, { message: 'provider cannot exceed 80 characters.' })
  provider?: string;

  @ApiPropertyOptional({ minLength: 2, maxLength: 2, example: 'CM' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toUpperCase();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsString({ message: 'country must be a 2-letter ISO code.' })
  @Matches(/^[A-Z]{2}$/, { message: 'country must contain exactly 2 uppercase letters (e.g. CM).' })
  country?: string;

  @ApiPropertyOptional({ maxLength: 120, example: 'awa@example.cm' })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsEmail({}, { message: 'email must be a valid email address.' })
  @MaxLength(120, { message: 'email cannot exceed 120 characters.' })
  email?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'notes must be a string.' })
  @MaxLength(255, { message: 'notes cannot exceed 255 characters.' })
  notes?: string;
}
