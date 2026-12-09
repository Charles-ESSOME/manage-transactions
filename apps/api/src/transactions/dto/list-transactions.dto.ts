import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionStatus, TransactionType } from '../transaction.enums';

/** Borne haute de `page` : au-delà, l'OFFSET déborde côté PostgreSQL et produit un 500. */
const MAX_PAGE = 100_000;
export const MAX_SEARCH_LENGTH = 100;

export class ListTransactionsDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE, default: 1 })
  @IsOptional() @Type(() => Number)
  @IsInt({ message: 'page must be an integer.' })
  @Min(1, { message: 'page must be at least 1.' })
  @Max(MAX_PAGE, { message: `page cannot exceed ${MAX_PAGE}.` })
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional() @Type(() => Number)
  @IsInt({ message: 'limit must be an integer.' })
  @Min(1, { message: 'limit must be at least 1.' })
  @Max(100, { message: 'limit cannot exceed 100.' })
  limit = 20;

  @ApiPropertyOptional({ maxLength: MAX_SEARCH_LENGTH, description: 'Search by reference, counterparty, or description.' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(MAX_SEARCH_LENGTH, { message: `q cannot exceed ${MAX_SEARCH_LENGTH} characters.` })
  q?: string;

  @ApiPropertyOptional({ enum: TransactionStatus })
  @IsOptional() @IsEnum(TransactionStatus, { message: 'status must be PENDING, APPROVED, or REJECTED.' })
  status?: TransactionStatus;

  @ApiPropertyOptional({ enum: TransactionType })
  @IsOptional() @IsEnum(TransactionType, { message: 'type must be DEPOSIT, WITHDRAWAL, or TRANSFER.' })
  type?: TransactionType;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional() @IsUUID('all', { message: 'beneficiaryId must be a valid UUID.' })
  beneficiaryId?: string;
}
