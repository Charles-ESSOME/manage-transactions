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
  @IsInt({ message: 'page doit être un entier.' })
  @Min(1, { message: 'page doit valoir au moins 1.' })
  @Max(MAX_PAGE, { message: `page ne peut pas dépasser ${MAX_PAGE}.` })
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional() @Type(() => Number)
  @IsInt({ message: 'limit doit être un entier.' })
  @Min(1, { message: 'limit doit valoir au moins 1.' })
  @Max(100, { message: 'limit ne peut pas dépasser 100.' })
  limit = 20;

  @ApiPropertyOptional({ maxLength: MAX_SEARCH_LENGTH, description: 'Recherche sur la référence, la contrepartie et la description.' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(MAX_SEARCH_LENGTH, { message: `q ne peut pas dépasser ${MAX_SEARCH_LENGTH} caractères.` })
  q?: string;

  @ApiPropertyOptional({ enum: TransactionStatus })
  @IsOptional() @IsEnum(TransactionStatus, { message: 'status doit valoir PENDING, APPROVED ou REJECTED.' })
  status?: TransactionStatus;

  @ApiPropertyOptional({ enum: TransactionType })
  @IsOptional() @IsEnum(TransactionType, { message: 'type doit valoir DEPOSIT, WITHDRAWAL ou TRANSFER.' })
  type?: TransactionType;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional() @IsUUID('all', { message: 'beneficiaryId doit être un UUID valide.' })
  beneficiaryId?: string;
}
