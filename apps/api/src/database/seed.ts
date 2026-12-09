import 'reflect-metadata';
import { DataSource } from 'typeorm';
import dataSource from './data-source';
import { BeneficiaryChannel } from '../beneficiaries/beneficiary.enums';
import { TransactionStatusHistory } from '../transactions/entities/transaction-status-history.entity';
import { Currency, TransactionStatus, TransactionType } from '../transactions/transaction.enums';

const SEED_BENEFICIARIES = [
  {
    name: 'Société Étoile',
    channel: BeneficiaryChannel.BANK,
    accountNumber: 'CM21 1000 5000 0012 3456 7890 123',
    provider: 'Afriland First Bank',
    country: 'CM',
    email: 'tresorerie@societe-etoile.cm',
    notes: 'Fournisseur principal Douala',
  },
  {
    name: "L'Association",
    channel: BeneficiaryChannel.MOBILE_MONEY,
    accountNumber: '+237 6 99 12 34 56',
    provider: 'Orange Money',
    country: 'CM',
    email: 'contact@lassociation.org',
    notes: 'Compte collecte associative',
  },
  {
    name: 'Marché Central',
    channel: BeneficiaryChannel.MOBILE_MONEY,
    accountNumber: '+237 6 77 45 89 10',
    provider: 'MTN MoMo',
    country: 'CM',
    email: null,
    notes: 'Point de vente Yaoundé',
  },
  {
    name: 'Global Services',
    channel: BeneficiaryChannel.WALLET,
    accountNumber: 'EJ-WALLET-88412',
    provider: 'Ejara Business',
    country: 'CI',
    email: 'finance@global-services.ci',
    notes: 'Prestataire régional UEMOA',
  },
  {
    name: 'Awa Ndiaye',
    channel: BeneficiaryChannel.MOBILE_MONEY,
    accountNumber: '+221 77 412 88 90',
    provider: 'Wave',
    country: 'SN',
    email: 'awa.ndiaye@example.sn',
    notes: null,
  },
  {
    name: 'Kouassi Distribution',
    channel: BeneficiaryChannel.CASH,
    accountNumber: 'AGENCE-AKWA-004',
    provider: 'Guichet Akwa',
    country: 'CM',
    email: null,
    notes: 'Retraits espèces vérifiés',
  },
];

async function seed(source: DataSource): Promise<void> {
  await source.initialize();
  try {
    await source.transaction(async (manager) => {
      const beneficiaryIdsByName = new Map<string, string>();
      for (const item of SEED_BENEFICIARIES) {
        await manager.query(
          `INSERT INTO beneficiaries (name, channel, account_number, provider, country, email, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (lower(btrim(name)), channel, lower(btrim(account_number))) DO NOTHING`,
          [item.name, item.channel, item.accountNumber, item.provider, item.country, item.email, item.notes],
        );
        const found = await manager.query(
          `SELECT id FROM beneficiaries WHERE lower(btrim(name)) = lower(btrim($1)) AND channel = $2 LIMIT 1`,
          [item.name, item.channel],
        ) as Array<{ id: string }>;
        if (found[0]) beneficiaryIdsByName.set(item.name, found[0].id);
      }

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
        // Latence de décision variable, de 25 minutes à ~20 heures après la création.
        const decidedAt = new Date(createdAt.getTime() + ((index * 37) % 1200 + 25) * 60 * 1000);
        const rejected = status === TransactionStatus.REJECTED;
        const amount = index === 3 ? '0.01' : index === 4 ? '999999999999.99' : `${(index * 137) % 100000}.${String(index % 100).padStart(2, '0')}`;
        const counterparty = counterparties[(index - 1) % counterparties.length] ?? 'Société Étoile';
        const beneficiaryId = beneficiaryIdsByName.get(counterparty) ?? null;
        const row = await manager.query(
          `INSERT INTO transactions (type, amount, currency, counterparty, beneficiary_id, description, status, rejection_reason, idempotency_key, created_at, updated_at, decided_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10, $11)
           ON CONFLICT (idempotency_key) DO NOTHING
           RETURNING id, status`,
          [Object.values(TransactionType)[(index - 1) % 3], amount, currencies[(index - 1) % currencies.length],
            counterparty, beneficiaryId, specialDescriptions.get(index) ?? `Seed transaction ${index}`,
            status, rejected ? 'Pièce justificative manquante' : null, `seed-${String(index).padStart(4, '0')}`,
            createdAt, status === TransactionStatus.PENDING ? null : decidedAt],
        ) as Array<{ id: string; status: TransactionStatus }>;
        const inserted = row[0];
        if (inserted) {
          // Toute transaction naît PENDING : une décision est un SECOND événement, postérieur.
          // Écrire une seule ligne NULL -> APPROVED ferait mentir le journal d'audit.
          const history = manager.getRepository(TransactionStatusHistory);
          await history.save({
            transaction_id: inserted.id, from_status: null,
            to_status: TransactionStatus.PENDING, reason: null, created_at: createdAt,
          });
          if (inserted.status !== TransactionStatus.PENDING) {
            await history.save({
              transaction_id: inserted.id, from_status: TransactionStatus.PENDING,
              to_status: inserted.status, reason: rejected ? 'Pièce justificative manquante' : null,
              created_at: decidedAt,
            });
          }
        }
      }

      // Rattache aussi les transactions de seed déjà présentes si elles n'ont pas encore de beneficiary_id.
      for (const [name, beneficiaryId] of beneficiaryIdsByName.entries()) {
        await manager.query(
          `UPDATE transactions SET beneficiary_id = $1 WHERE beneficiary_id IS NULL AND counterparty = $2 AND idempotency_key LIKE 'seed-%'`,
          [beneficiaryId, name],
        );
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
