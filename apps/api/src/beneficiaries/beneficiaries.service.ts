import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository, SelectQueryBuilder } from 'typeorm';
import type { PaginationMeta } from '../transactions/dto/transaction-response.dto';
import { CreateBeneficiaryDto } from './dto/create-beneficiary.dto';
import { ListBeneficiariesDto } from './dto/list-beneficiaries.dto';
import { UpdateBeneficiaryDto } from './dto/update-beneficiary.dto';
import { Beneficiary } from './entities/beneficiary.entity';

function isPgErrorCode(error: unknown, code: string): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError = error.driverError as { code?: unknown } | undefined;
  return driverError?.code === code;
}

@Injectable()
export class BeneficiariesService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Beneficiary) private readonly beneficiaries: Repository<Beneficiary>,
  ) {}

  async create(dto: CreateBeneficiaryDto): Promise<{ beneficiary: Beneficiary; transactionsCount: number }> {
    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        const repository = manager.getRepository(Beneficiary);
        const entity = repository.create({
          name: dto.name,
          channel: dto.channel,
          account_number: dto.accountNumber,
          provider: dto.provider ?? null,
          country: dto.country ?? null,
          email: dto.email ?? null,
          notes: dto.notes ?? null,
        });
        return repository.save(entity);
      });
      return { beneficiary: saved, transactionsCount: 0 };
    } catch (error: unknown) {
      if (isPgErrorCode(error, '23505')) {
        throw new ConflictException({
          code: 'BENEFICIARY_ALREADY_EXISTS',
          message: 'Un bénéficiaire identique avec ce canal et ce numéro de compte existe déjà.',
          details: null,
        });
      }
      throw error;
    }
  }

  async list(query: ListBeneficiariesDto): Promise<{
    data: Array<{ beneficiary: Beneficiary; transactionsCount: number }>;
    meta: PaginationMeta;
  }> {
    const builder = this.filteredQuery(query);
    const total = await builder.clone().getCount();
    const rows = await builder
      .orderBy('beneficiary.created_at', 'DESC')
      .addOrderBy('beneficiary.id', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getMany();

    const counts = await this.transactionCountsFor(rows.map((item) => item.id));
    return {
      data: rows.map((beneficiary) => ({
        beneficiary,
        transactionsCount: counts.get(beneficiary.id) ?? 0,
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async findOne(id: string): Promise<{ beneficiary: Beneficiary; transactionsCount: number }> {
    const beneficiary = await this.beneficiaries.findOneBy({ id });
    if (!beneficiary) throw new NotFoundException();
    const counts = await this.transactionCountsFor([id]);
    return { beneficiary, transactionsCount: counts.get(id) ?? 0 };
  }

  async update(id: string, dto: UpdateBeneficiaryDto): Promise<{ beneficiary: Beneficiary; transactionsCount: number }> {
    try {
      const updated = await this.dataSource.transaction(async (manager) => {
        const repository = manager.getRepository(Beneficiary);
        const existing = await repository.findOneBy({ id });
        if (!existing) throw new NotFoundException();

        if (dto.name !== undefined) existing.name = dto.name;
        if (dto.channel !== undefined) existing.channel = dto.channel;
        if (dto.accountNumber !== undefined) existing.account_number = dto.accountNumber;
        if (dto.provider !== undefined) existing.provider = dto.provider;
        if (dto.country !== undefined) existing.country = dto.country;
        if (dto.email !== undefined) existing.email = dto.email;
        if (dto.notes !== undefined) existing.notes = dto.notes;
        existing.updated_at = new Date();

        return repository.save(existing);
      });
      const counts = await this.transactionCountsFor([id]);
      return { beneficiary: updated, transactionsCount: counts.get(id) ?? 0 };
    } catch (error: unknown) {
      if (isPgErrorCode(error, '23505')) {
        throw new ConflictException({
          code: 'BENEFICIARY_ALREADY_EXISTS',
          message: 'Un bénéficiaire identique avec ce canal et ce numéro de compte existe déjà.',
          details: null,
        });
      }
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        const result = await manager.getRepository(Beneficiary).delete({ id });
        if ((result.affected ?? 0) === 0) throw new NotFoundException();
      });
    } catch (error: unknown) {
      if (isPgErrorCode(error, '23503')) {
        throw new ConflictException({
          code: 'BENEFICIARY_IN_USE',
          message: 'Impossible de supprimer ce bénéficiaire car des transactions y sont rattachées.',
          details: null,
        });
      }
      throw error;
    }
  }

  private filteredQuery(query: ListBeneficiariesDto): SelectQueryBuilder<Beneficiary> {
    const builder = this.beneficiaries.createQueryBuilder('beneficiary');
    if (query.channel) builder.andWhere('beneficiary.channel = :channel', { channel: query.channel });
    if (query.q !== undefined && query.q.length > 0) {
      const escaped = query.q.replace(/[\\%_]/g, '\\$&');
      builder.andWhere(
        `(beneficiary.name ILIKE :search ESCAPE E'\\\\' OR beneficiary.account_number ILIKE :search ESCAPE E'\\\\' OR COALESCE(beneficiary.provider, '') ILIKE :search ESCAPE E'\\\\' OR COALESCE(beneficiary.email, '') ILIKE :search ESCAPE E'\\\\')`,
        { search: `%${escaped}%` },
      );
    }
    return builder;
  }

  private async transactionCountsFor(ids: string[]): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (ids.length === 0) return map;
    const rows = await this.dataSource.query(
      `SELECT beneficiary_id, COUNT(*)::int AS count FROM transactions WHERE beneficiary_id = ANY($1::uuid[]) GROUP BY beneficiary_id`,
      [ids],
    ) as Array<{ beneficiary_id: string; count: number }>;
    for (const row of rows) map.set(row.beneficiary_id, row.count);
    return map;
  }
}
