import 'reflect-metadata';
import { DataSource } from 'typeorm';
import dataSource from './data-source';
import { Transaction } from '../transactions/entities/transaction.entity';
import { TransactionStatusHistory } from '../transactions/entities/transaction-status-history.entity';
import { Currency, TransactionStatus, TransactionType } from '../transactions/transaction.enums';

async function seed(source: DataSource): Promise<void> {
  await source.initialize();
  try {
    await source.transaction(async (manager) => {
      const now = Date.now();
      const currencies = [Currency.XAF, Currency.XOF, Currency.EUR, Currency.USD];
      const counterparties = ['Société Étoile', "L'Association", 'Marché Central', 'Global Services'];
      const specialDescriptions = new Map<number, string>([
        [2, 'Paiement avec 100% de remise_et code'],
        [3, 'Montant minimum'],
        [4, 'Transaction importante'],
        [5, 'x'.repeat(255)],
      ]);
      for (let index = 1; index <= 60; index += 1) {
        const status = index <= 24 ? TransactionStatus.PENDING
          : index <= 45 ? TransactionStatus.APPROVED : TransactionStatus.REJECTED;
        const createdAt = new Date(now - ((index * 23) % 60) * 24 * 60 * 60 * 1000 - index * 1000);
        const rejected = status === TransactionStatus.REJECTED;
        const amount = index === 3 ? '0.01' : index === 4 ? '999999999999.99' : `${(index * 137) % 100000}.${String(index % 100).padStart(2, '0')}`;
        const row = await manager.query(
          `INSERT INTO transactions (type, amount, currency, counterparty, description, status, rejection_reason, idempotency_key, created_at, updated_at, decided_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, $10)
           ON CONFLICT (idempotency_key) DO NOTHING
           RETURNING id, status`,
          [Object.values(TransactionType)[(index - 1) % 3], amount, currencies[(index - 1) % currencies.length],
            counterparties[(index - 1) % counterparties.length], specialDescriptions.get(index) ?? `Seed transaction ${index}`,
            status, rejected ? 'Rejected by seed example' : null, `seed-${String(index).padStart(4, '0')}`,
            createdAt, status === TransactionStatus.PENDING ? null : createdAt],
        ) as Array<{ id: string; status: TransactionStatus }>;
        const inserted = row[0];
        if (inserted) {
          await manager.getRepository(TransactionStatusHistory).save({
            transaction_id: inserted.id, from_status: null, to_status: inserted.status,
            reason: rejected ? 'Rejected by seed example' : null, created_at: createdAt,
          });
        }
      }
    });
  } finally {
    await source.destroy();
  }
}

void seed(dataSource).catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Seed failed'}\n`);
  process.exitCode = 1;
});
