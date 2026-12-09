import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, SelectQueryBuilder } from 'typeorm';
import { Beneficiary } from '../beneficiaries/entities/beneficiary.entity';
import { Transaction } from './entities/transaction.entity';
import { TransactionStatusHistory } from './entities/transaction-status-history.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ListTransactionsDto } from './dto/list-transactions.dto';
import type { PaginationMeta } from './dto/transaction-response.dto';
import { TransactionStatus } from './transaction.enums';
import { sourceStatusesFor } from './transaction-status.machine';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Transaction) private readonly transactions: Repository<Transaction>,
  ) {}

  async create(dto: CreateTransactionDto, idempotencyKey?: string): Promise<{ transaction: Transaction; created: boolean }> {
    return this.dataSource.transaction(async (manager) => {
      const normalizedAmount = this.normalizeAmount(dto.amount);
      let resolvedBeneficiary: Beneficiary | null = null;
      if (dto.beneficiaryId) {
        resolvedBeneficiary = await manager.getRepository(Beneficiary).findOneBy({ id: dto.beneficiaryId });
        if (!resolvedBeneficiary) {
          throw new NotFoundException({
            code: 'NOT_FOUND',
            message: 'Le bénéficiaire sélectionné est introuvable.',
            details: null,
          });
        }
      }
      const resolvedCounterparty = resolvedBeneficiary ? resolvedBeneficiary.name : (dto.counterparty ?? '');

      const inserted: unknown = await manager.query(
        `INSERT INTO transactions (type, amount, currency, counterparty, beneficiary_id, description, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING *`,
        [
          dto.type,
          normalizedAmount,
          dto.currency,
          resolvedCounterparty,
          resolvedBeneficiary?.id ?? null,
          dto.description ?? null,
          idempotencyKey ?? null,
        ],
      );
      const insertedId = this.returnedId(inserted);
      const repository = manager.getRepository(Transaction);

      if (!insertedId) {
        if (idempotencyKey === undefined) throw new Error("L'insertion n'a renvoyé aucune ligne alors qu'aucune clé d'idempotence n'était fournie.");
        const existing = await repository.findOne({ where: { idempotency_key: idempotencyKey }, relations: { beneficiary: true } });
        if (!existing) throw new Error("La ligne en conflit d'idempotence n'a pas pu être relue.");

        const sameRequest = existing.type === dto.type
          && this.normalizeAmount(existing.amount) === normalizedAmount
          && existing.currency === dto.currency
          && existing.counterparty === resolvedCounterparty
          && (existing.beneficiary_id ?? null) === (resolvedBeneficiary?.id ?? null)
          && existing.description === (dto.description ?? null);
        if (!sameRequest) {
          throw new UnprocessableEntityException({
            code: 'IDEMPOTENCY_KEY_REUSED',
            message: 'Cette clé d’idempotence a déjà été utilisée pour une autre transaction.',
            details: null,
          });
        }
        return { transaction: existing, created: false };
      }

      const saved = await repository.findOne({ where: { id: insertedId }, relations: { beneficiary: true } });
      if (!saved) throw new NotFoundException();
      await manager.getRepository(TransactionStatusHistory).save({
        transaction_id: saved.id, from_status: null, to_status: saved.status, reason: null,
      });
      return { transaction: saved, created: true };
    });
  }

  private normalizeAmount(amount: string): string {
    const [integerPart = '0', fractionPart = ''] = amount.split('.');
    const integer = integerPart.replace(/^0+(?=\d)/, '') || '0';
    return `${integer}.${fractionPart.padEnd(2, '0')}`;
  }

  private returnedId(result: unknown): string | undefined {
    if (!Array.isArray(result) || result.length === 0) return undefined;
    const first: unknown = result[0];
    if (typeof first !== 'object' || first === null || !('id' in first)) return undefined;
    return typeof first.id === 'string' ? first.id : undefined;
  }

  async list(query: ListTransactionsDto): Promise<{ data: Transaction[]; meta: PaginationMeta }> {
    const builder = this.filteredQuery(query).leftJoinAndSelect('transaction.beneficiary', 'beneficiary');
    const total = await builder.clone().getCount();
    // Tri stable : `created_at` seul laisserait des doublons ou des trous entre deux pages.
    const data = await builder.orderBy('transaction.created_at', 'DESC')
      .addOrderBy('transaction.id', 'DESC')
      .skip((query.page - 1) * query.limit).take(query.limit).getMany();
    return {
      data,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async findOne(id: string): Promise<Transaction> {
    const transaction = await this.transactions.findOne({
      where: { id },
      relations: { history: true, beneficiary: true },
      order: { history: { created_at: 'ASC', id: 'ASC' } },
    });
    if (!transaction) throw new NotFoundException();
    return transaction;
  }

  async decide(id: string, target: TransactionStatus.APPROVED | TransactionStatus.REJECTED, reason?: string): Promise<Transaction> {
    return this.dataSource.transaction(async (manager) => {
      // La mise à jour conditionnelle est à la fois la règle métier et le verrou de concurrence :
      // les statuts de départ acceptés viennent de la machine à états, jamais d'une constante.
      const allowedSources = sourceStatusesFor(target);
      const updateResult = await manager.createQueryBuilder()
        .update(Transaction)
        .set({
          status: target,
          decided_at: () => 'now()',
          updated_at: () => 'now()',
          rejection_reason: target === TransactionStatus.REJECTED ? reason ?? null : null,
        })
        .where('id = :id AND status IN (:...allowedSources)', { id, allowedSources })
        .returning('*')
        .execute();

      if (updateResult.affected === 0) {
        // L'UPDATE n'a touché aucune ligne : soit la transaction n'existe pas,
        // soit elle n'est plus PENDING — et aucune sortie d'un statut terminal n'est permise.
        const current = await manager.getRepository(Transaction).findOneBy({ id });
        if (!current) throw new NotFoundException();
        throw new ConflictException({
          code: 'INVALID_STATUS_TRANSITION',
          message: `Cette transaction est déjà ${current.status === TransactionStatus.APPROVED ? 'approuvée' : 'rejetée'} : aucune autre décision n'est possible.`,
          details: { currentStatus: current.status },
        });
      }

      // Un seul statut de départ mène aujourd'hui à une décision : l'historique peut donc le
      // nommer sans relire la ligne. Si la machine en autorisait plusieurs, il faudrait capturer
      // l'ancien statut dans la mise à jour elle-même.
      const [fromStatus = null] = allowedSources;
      await manager.getRepository(TransactionStatusHistory).save({
        transaction_id: id,
        from_status: fromStatus,
        to_status: target,
        reason: target === TransactionStatus.REJECTED ? reason ?? null : null,
      });

      const decided = await manager.getRepository(Transaction).findOne({
        where: { id },
        relations: { history: true, beneficiary: true },
        order: { history: { created_at: 'ASC', id: 'ASC' } },
      });
      if (!decided) throw new NotFoundException();
      return decided;
    });
  }

  private filteredQuery(query: ListTransactionsDto): SelectQueryBuilder<Transaction> {
    const builder = this.transactions.createQueryBuilder('transaction');
    if (query.status) builder.andWhere('transaction.status = :status', { status: query.status });
    if (query.type) builder.andWhere('transaction.type = :type', { type: query.type });
    if (query.beneficiaryId) builder.andWhere('transaction.beneficiary_id = :beneficiaryId', { beneficiaryId: query.beneficiaryId });
    if (query.q !== undefined && query.q.length > 0) {
      const escaped = query.q.replace(/[\\%_]/g, '\\$&');
      builder.andWhere(`(transaction.reference ILIKE :search ESCAPE E'\\\\' OR transaction.counterparty ILIKE :search ESCAPE E'\\\\' OR transaction.description ILIKE :search ESCAPE E'\\\\')`, { search: `%${escaped}%` });
    }
    return builder;
  }
}
