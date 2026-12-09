import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BeneficiaryChannel } from '../beneficiary.enums';

const MAX_PAGE = 100_000;
const MAX_SEARCH_LENGTH = 100;

export class ListBeneficiariesDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page must be an integer.' })
  @Min(1, { message: 'page must be at least 1.' })
  @Max(MAX_PAGE, { message: `page cannot exceed ${MAX_PAGE}.` })
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit must be an integer.' })
  @Min(1, { message: 'limit must be at least 1.' })
  @Max(100, { message: 'limit cannot exceed 100.' })
  limit = 20;

  @ApiPropertyOptional({ maxLength: MAX_SEARCH_LENGTH, description: 'Search by name, account number, provider, or email.' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(MAX_SEARCH_LENGTH, { message: `q cannot exceed ${MAX_SEARCH_LENGTH} characters.` })
  q?: string;

  @ApiPropertyOptional({ enum: BeneficiaryChannel })
  @IsOptional()
  @IsEnum(BeneficiaryChannel, { message: 'channel must be MOBILE_MONEY, BANK, WALLET, or CASH.' })
  channel?: BeneficiaryChannel;
}
