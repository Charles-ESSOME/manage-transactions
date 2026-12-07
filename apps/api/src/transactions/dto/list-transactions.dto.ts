import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { TransactionStatus, TransactionType } from '../transaction.enums';

export class ListTransactionsDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;

  @IsOptional() @IsString()
  q?: string;

  @IsOptional() @IsEnum(TransactionStatus)
  status?: TransactionStatus;

  @IsOptional() @IsEnum(TransactionType)
  type?: TransactionType;
}
