import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../transactions/dto/transaction-response.dto';
import { BeneficiaryChannel } from '../beneficiary.enums';
import { Beneficiary } from '../entities/beneficiary.entity';

export class BeneficiaryResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: BeneficiaryChannel }) channel!: BeneficiaryChannel;
  @ApiProperty() accountNumber!: string;
  @ApiPropertyOptional({ nullable: true }) provider!: string | null;
  @ApiPropertyOptional({ nullable: true }) country!: string | null;
  @ApiPropertyOptional({ nullable: true }) email!: string | null;
  @ApiPropertyOptional({ nullable: true }) notes!: string | null;
  @ApiProperty() transactionsCount!: number;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;

  static fromEntity(entity: Beneficiary, transactionsCount = 0): BeneficiaryResponseDto {
    return Object.assign(new BeneficiaryResponseDto(), {
      id: entity.id,
      name: entity.name,
      channel: entity.channel,
      accountNumber: entity.account_number,
      provider: entity.provider,
      country: entity.country?.trim() ?? null,
      email: entity.email,
      notes: entity.notes,
      transactionsCount,
      createdAt: entity.created_at.toISOString(),
      updatedAt: entity.updated_at.toISOString(),
    });
  }
}

export class BeneficiaryPageDto {
  @ApiProperty({ type: [BeneficiaryResponseDto] }) data!: BeneficiaryResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}
