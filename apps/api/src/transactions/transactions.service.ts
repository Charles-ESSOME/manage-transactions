import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, SelectQueryBuilder } from 'typeorm';
import { Transaction } from './entities/transaction.entity';
import { TransactionStatusHistory } from './entities/transaction-status-history.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ListTransactionsDto } from './dto/list-transactions.dto';
import { TransactionStatus } from './transaction.enums';
import { canTransition } from './transaction-status.machine';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Transaction) private readonly transactions: Repository<Transaction>,
  ) {}

  async create(dto: CreateTransactionDto): Promise<Transaction> {
    return this.dataSource.transaction(async (manager) => {
      try {
        const repository = manager.getRepository(Transaction);
        const transaction = repository.create({
          type: dto.type, amount: dto.amount, currency: dto.currency,
          counterparty: dto.counterparty, description: dto.description ?? null,
        });
        const saved = await repository.save(transaction);
        await manager.getRepository(TransactionStatusHistory).save({
          transaction_id: saved.id, from_status: null, to_status: saved.status, reason: null,
        });
        return saved;
      } catch (error: unknown) {
        throw error;
      }
    });
  }

  async list(query: ListTransactionsDto): Promise<{ data: Transaction[]; total: number }> {
    const builder = this.filteredQuery(query);
    const total = await builder.clone().getCount();
    const data = await builder.orderBy('transaction.created_at', 'DESC')
      .addOrderBy('transaction.id', 'DESC')
      .skip((query.page - 1) * query.limit).take(query.limit).getMany();
    return { data, total };
  }

  async findOne(id: string): Promise<Transaction> {
    const transaction = await this.transactions.findOne({
      where: { id }, relations: { history: true }, order: { history: { created_at: 'ASC', id: 'ASC' } },
    });
    if (!transaction) throw new NotFoundException();
    return transaction;
  }

  async decide(id: string, target: TransactionStatus.APPROVED | TransactionStatus.REJECTED, reason?: string): Promise<Transaction> {
    return this.dataSource.transaction(async (manager) => {
      const updateResult = await manager.createQueryBuilder()
        .update(Transaction)
        .set({
          status: target,
          decided_at: () => 'now()',
          updated_at: () => 'now()',
          rejection_reason: target === TransactionStatus.REJECTED ? reason ?? null : null,
        })
        .where('id = :id AND status = :pending', { id, pending: TransactionStatus.PENDING })
        .returning('*')
        .execute();

      if (updateResult.affected === 0) {
        const current = await manager.getRepository(Transaction).findOneBy({ id });
        if (!current) throw new NotFoundException();
        if (!canTransition(current.status, target)) {
          throw new ConflictException({
            code: 'INVALID_STATUS_TRANSITION',
            message: 'Transaction has already been decided',
            details: { currentStatus: current.status },
          });
        }
        throw new ConflictException({
          code: 'INVALID_STATUS_TRANSITION',
          message: 'Transaction status cannot be changed',
          details: { currentStatus: current.status },
        });
      }

      await manager.getRepository(TransactionStatusHistory).save({
        transaction_id: id,
        from_status: TransactionStatus.PENDING,
        to_status: target,
        reason: target === TransactionStatus.REJECTED ? reason ?? null : null,
      });

      const decided = await manager.getRepository(Transaction).findOne({
        where: { id },
        relations: { history: true },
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
    if (query.q !== undefined && query.q.length > 0) {
      const escaped = query.q.replace(/[\\%_]/g, '\\$&');
      builder.andWhere(`(transaction.reference ILIKE :search ESCAPE E'\\\\' OR transaction.counterparty ILIKE :search ESCAPE E'\\\\' OR transaction.description ILIKE :search ESCAPE E'\\\\')`, { search: `%${escaped}%` });
    }
    return builder;
  }
}
