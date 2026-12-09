import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BeneficiaryChannel } from '../../beneficiaries/beneficiary.enums';
import { Beneficiary } from '../../beneficiaries/entities/beneficiary.entity';
import { TransactionStatus, TransactionType, Currency } from '../transaction.enums';
import { Transaction } from '../entities/transaction.entity';
import { TransactionStatusHistory } from '../entities/transaction-status-history.entity';

export class TransactionBeneficiarySummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: BeneficiaryChannel }) channel!: BeneficiaryChannel;
  @ApiProperty() accountNumber!: string;
  @ApiPropertyOptional({ nullable: true }) provider!: string | null;

  static fromEntity(beneficiary: Beneficiary): TransactionBeneficiarySummaryDto {
    return Object.assign(new TransactionBeneficiarySummaryDto(), {
      id: beneficiary.id,
      name: beneficiary.name,
      channel: beneficiary.channel,
      accountNumber: beneficiary.account_number,
      provider: beneficiary.provider,
    });
  }
}

export class TransactionHistoryResponseDto {
  id!: string;
  fromStatus!: TransactionStatus | null;
  toStatus!: TransactionStatus;
  reason!: string | null;
  createdAt!: string;

  static fromEntity(history: TransactionStatusHistory): TransactionHistoryResponseDto {
    return Object.assign(new TransactionHistoryResponseDto(), {
      id: String(history.id), fromStatus: history.from_status, toStatus: history.to_status,
      reason: history.reason, createdAt: history.created_at.toISOString(),
    });
  }
}

export class TransactionResponseDto {
  id!: string;
  reference!: string;
  type!: TransactionType;
  amount!: string;
  currency!: Currency;
  counterparty!: string;
  beneficiaryId!: string | null;
  beneficiary?: TransactionBeneficiarySummaryDto | null;
  description!: string | null;
  status!: TransactionStatus;
  rejectionReason!: string | null;
  createdAt!: string;
  updatedAt!: string;
  decidedAt!: string | null;
  history?: TransactionHistoryResponseDto[];

  static fromEntity(entity: Transaction, includeHistory = false): TransactionResponseDto {
    const result = Object.assign(new TransactionResponseDto(), {
      id: entity.id, reference: entity.reference, type: entity.type, amount: entity.amount,
      currency: entity.currency.trim(), counterparty: entity.counterparty,
      beneficiaryId: entity.beneficiary_id ?? null,
      beneficiary: entity.beneficiary ? TransactionBeneficiarySummaryDto.fromEntity(entity.beneficiary) : null,
      description: entity.description, status: entity.status,
      rejectionReason: entity.rejection_reason,
      createdAt: entity.created_at.toISOString(), updatedAt: entity.updated_at.toISOString(),
      decidedAt: entity.decided_at?.toISOString() ?? null,
    });
    if (includeHistory) result.history = (entity.history ?? []).map(TransactionHistoryResponseDto.fromEntity);
    return result;
  }
}

export type PaginationMeta = { page: number; limit: number; total: number; totalPages: number };

export class PaginationMetaDto implements PaginationMeta {
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() total!: number;
  @ApiProperty() totalPages!: number;
}

export class TransactionPageDto {
  @ApiProperty({ type: [TransactionResponseDto] }) data!: TransactionResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}

export class ApiErrorBodyDto {
  @ApiProperty({ example: "VALIDATION_ERROR" }) code!: string;
  @ApiProperty({ example: "La requete est invalide." }) message!: string;
  @ApiPropertyOptional({ nullable: true, description: 'Array of { field, message } for 400 responses; otherwise a free-form object.' })
  details!: unknown;
  @ApiProperty({ example: "0f1c2d3e-4a5b-6c7d-8e9f-0a1b2c3d4e5f" }) requestId!: string;
}

export class ApiErrorDto {
  @ApiProperty({ type: ApiErrorBodyDto }) error!: ApiErrorBodyDto;
}
