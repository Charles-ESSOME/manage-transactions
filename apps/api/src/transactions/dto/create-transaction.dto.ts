import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Currency, TransactionType } from '../transaction.enums';

export class CreateTransactionDto {
  @IsEnum(TransactionType)
  type!: TransactionType;

  @IsString()
  @Matches(/^\d{1,12}(\.\d{1,2})?$/)
  @Matches(/^(?!0+(?:\.0{1,2})?$).+/)
  amount!: string;

  @IsEnum(Currency)
  currency!: Currency;

  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(2, 100)
  counterparty!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
