import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { Transaction } from '../src/transactions/entities/transaction.entity';
import { TransactionStatusHistory } from '../src/transactions/entities/transaction-status-history.entity';
import { TransactionStatus } from '../src/transactions/transaction.enums';

type TransactionBody = {
  id: string;
  amount: string;
  status: string;
  decidedAt: string | null;
  history: Array<{ toStatus: string; reason: string | null }>;
};
type CreatedTransactionBody = { id: string };
type TransactionListBody = {
  data: Array<{ reference: string; status: string }>;
  meta: { page: number; limit: number; total: number; totalPages: number };
};

describe('Transaction decisions (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;

  async function createTransaction(extra: Record<string, unknown> = {}): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .send({
        type: 'DEPOSIT', amount: '125.50', currency: 'XAF', counterparty: 'Test partner',
        ...extra,
      })
      .expect(201);
    return (response.body as TransactionBody).id;
  }

  async function installFailingHistoryTrigger(): Promise<void> {
    await database.query(`
      CREATE FUNCTION test_fail_history() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'forced failure'; END $$
    `);
    await database.query(`
      CREATE TRIGGER test_fail_history BEFORE INSERT ON transaction_status_history
      FOR EACH ROW EXECUTE FUNCTION test_fail_history()
    `);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    database = app.get(DataSource);
  });

  beforeEach(async () => {
    await database.query('TRUNCATE TABLE transaction_status_history, transactions, beneficiaries RESTART IDENTITY');
  });

  afterEach(async () => {
    await database.query('DROP TRIGGER IF EXISTS test_fail_history ON transaction_status_history');
    await database.query('DROP FUNCTION IF EXISTS test_fail_history()');
  });

  afterAll(async () => {
    await app.close();
  });

  it('approves and adds a decision history row', async () => {
    const id = await createTransaction();
    const beforeCount = await database.getRepository(TransactionStatusHistory).countBy({ transaction_id: id });

    const response = await request(app.getHttpServer()).post(`/api/v1/transactions/${id}/approve`).expect(200);
    const body = response.body as TransactionBody;
    expect(body.status).toBe('APPROVED');
    expect(body.decidedAt).toEqual(expect.any(String));
    expect(typeof body.amount).toBe('string');
    expect(await database.getRepository(TransactionStatusHistory).countBy({ transaction_id: id })).toBe(beforeCount + 1);
  });

  it('rejects a missing reason and accepts a cleaned reason', async () => {
    const missingReasonId = await createTransaction();
    const invalid = await request(app.getHttpServer())
      .post(`/api/v1/transactions/${missingReasonId}/reject`).send({}).expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const id = await createTransaction();
    const response = await request(app.getHttpServer())
      .post(`/api/v1/transactions/${id}/reject`).send({ reason: '  Insufficient funds  ' }).expect(200);
    const body = response.body as TransactionBody;
    expect(body.status).toBe('REJECTED');
    expect(body.history.at(-1)?.toStatus).toBe('REJECTED');
    expect(body.history.at(-1)?.reason).toBe('Insufficient funds');
  });

  it('returns 409 and currentStatus for repeated decisions', async () => {
    const id = await createTransaction();
    await request(app.getHttpServer()).post(`/api/v1/transactions/${id}/approve`).expect(200);

    for (const route of ['approve', 'reject']) {
      const response = await request(app.getHttpServer())
        .post(`/api/v1/transactions/${id}/${route}`)
        .send(route === 'reject' ? { reason: 'Already decided' } : {})
        .expect(409);
      expect(response.body.error.code).toBe('INVALID_STATUS_TRANSITION');
      expect(response.body.error.details).toEqual({ currentStatus: 'APPROVED' });
    }
  });

  it('returns 404 for a missing transaction and 400 for an invalid UUID', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/transactions/00000000-0000-4000-8000-000000000000/approve').expect(404);
    await request(app.getHttpServer()).post('/api/v1/transactions/invalid/approve').expect(400);
  });

  it('rejects a client supplied status on creation', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .send({ type: 'DEPOSIT', amount: '1', currency: 'XAF', counterparty: 'Test', status: 'APPROVED' })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns the existing transaction for a repeated key and identical content', async () => {
    const payload = { type: 'DEPOSIT', amount: '125.5', currency: 'XAF', counterparty: 'Test partner', description: 'Invoice' };
    const first = await request(app.getHttpServer())
      .post('/api/v1/transactions').set('Idempotency-Key', 'same-request-key').send(payload).expect(201);
    const second = await request(app.getHttpServer())
      .post('/api/v1/transactions').set('Idempotency-Key', 'same-request-key')
      .send({ ...payload, amount: '125.50' }).expect(200);
    const firstBody = first.body as CreatedTransactionBody;
    const secondBody = second.body as CreatedTransactionBody;

    expect(secondBody.id).toBe(firstBody.id);
    expect(first.headers.location).toBe(`/api/v1/transactions/${firstBody.id}`);
    expect(second.headers.location).toBeUndefined();
    expect(await database.getRepository(Transaction).count()).toBe(1);
    expect(await database.getRepository(TransactionStatusHistory).count()).toBe(1);
  });

  it('rejects reusing a key with different transaction content', async () => {
    const payload = { type: 'DEPOSIT', amount: '125.50', currency: 'XAF', counterparty: 'Test partner' };
    await request(app.getHttpServer())
      .post('/api/v1/transactions').set('Idempotency-Key', 'changed-request-key').send(payload).expect(201);
    const response = await request(app.getHttpServer())
      .post('/api/v1/transactions').set('Idempotency-Key', 'changed-request-key')
      .send({ ...payload, amount: '126.50' }).expect(422);

    expect(response.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(response.body.error.message).toContain('already been used');
    expect(response.body.error.message).not.toContain('duplicate key');
    expect(await database.getRepository(Transaction).count()).toBe(1);
    expect(await database.getRepository(TransactionStatusHistory).count()).toBe(1);
  });

  it('creates one row for two simultaneous requests with the same key', async () => {
    const payload = { type: 'TRANSFER', amount: '45', currency: 'EUR', counterparty: 'Concurrent partner' };
    const outcomes = await Promise.all([
      request(app.getHttpServer()).post('/api/v1/transactions').set('Idempotency-Key', 'concurrent-request-key').send(payload),
      request(app.getHttpServer()).post('/api/v1/transactions').set('Idempotency-Key', 'concurrent-request-key').send(payload),
    ]);

    expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([200, 201]);
    const firstBody = outcomes[0]?.body as CreatedTransactionBody | undefined;
    const secondBody = outcomes[1]?.body as CreatedTransactionBody | undefined;
    expect(firstBody?.id).toBe(secondBody?.id);
    expect(await database.getRepository(Transaction).count()).toBe(1);
    expect(await database.getRepository(TransactionStatusHistory).count()).toBe(1);
  });

  it('creates separate transactions when no idempotency key is supplied', async () => {
    const payload = { type: 'WITHDRAWAL', amount: '25', currency: 'XOF', counterparty: 'No key partner' };
    const first = await request(app.getHttpServer()).post('/api/v1/transactions').send(payload).expect(201);
    const second = await request(app.getHttpServer()).post('/api/v1/transactions').send(payload).expect(201);

    const firstBody = first.body as CreatedTransactionBody;
    const secondBody = second.body as CreatedTransactionBody;
    expect(firstBody.id).not.toBe(secondBody.id);
    expect(await database.getRepository(Transaction).count()).toBe(2);
    expect(await database.getRepository(TransactionStatusHistory).count()).toBe(2);
  });

  it('validates the optional idempotency key length', async () => {
    const payload = { type: 'DEPOSIT', amount: '10', currency: 'XAF', counterparty: 'Test partner' };
    const response = await request(app.getHttpServer())
      .post('/api/v1/transactions').set('Idempotency-Key', 'k'.repeat(129)).send(payload).expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await database.getRepository(Transaction).count()).toBe(0);
  });

  it('allows exactly one of two simultaneous approvals', async () => {
    const id = await createTransaction();
    const outcomes = await Promise.all([
      request(app.getHttpServer()).post(`/api/v1/transactions/${id}/approve`),
      request(app.getHttpServer()).post(`/api/v1/transactions/${id}/approve`),
    ]);

    expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([200, 409]);
    expect(await database.getRepository(TransactionStatusHistory).countBy({
      transaction_id: id,
      from_status: TransactionStatus.PENDING,
      to_status: TransactionStatus.APPROVED,
    })).toBe(1);
  });

  describe('liste, pagination et recherche', () => {
    async function seedRows(): Promise<void> {
      await createTransaction({ counterparty: 'Orange Money', description: 'Dépôt agence Akwa' });
      await createTransaction({ counterparty: 'MTN MoMo', description: 'Remise de 100% sur le_code' });
      await createTransaction({ counterparty: 'Société Étoile', type: 'WITHDRAWAL', currency: 'EUR' });
      await createTransaction({ counterparty: "L'Association", type: 'TRANSFER', currency: 'XOF' });
    }

    it('renvoie des métadonnées de pagination cohérentes et un tri stable', async () => {
      await seedRows();

      const first = await request(app.getHttpServer()).get('/api/v1/transactions?page=1&limit=2').expect(200);
      const body = first.body as TransactionListBody;
      expect(body.meta).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
      expect(body.data).toHaveLength(2);

      const second = await request(app.getHttpServer()).get('/api/v1/transactions?page=2&limit=2').expect(200);
      const secondBody = second.body as TransactionListBody;
      // Tri `created_at DESC, id DESC` : aucune référence ne doit apparaître sur les deux pages.
      const references = [...body.data, ...secondBody.data].map((row) => row.reference);
      expect(new Set(references).size).toBe(4);
    });

    it('renvoie une liste vide, et non une erreur, au-delà de la dernière page', async () => {
      await seedRows();
      const response = await request(app.getHttpServer()).get('/api/v1/transactions?page=99').expect(200);
      const body = response.body as TransactionListBody;
      expect(body.data).toEqual([]);
      expect(body.meta.total).toBe(4);
    });

    it('cherche le caractère % littéralement au lieu de le traiter comme un joker', async () => {
      await seedRows();

      const litteral = await request(app.getHttpServer()).get('/api/v1/transactions?q=100%25').expect(200);
      expect((litteral.body as TransactionListBody).meta.total).toBe(1);

      // `_` est aussi un joker SQL : « le_code » doit matcher, « leXcode » non.
      const underscore = await request(app.getHttpServer()).get('/api/v1/transactions?q=le_code').expect(200);
      expect((underscore.body as TransactionListBody).meta.total).toBe(1);
      const wildcard = await request(app.getHttpServer()).get('/api/v1/transactions?q=leXcode').expect(200);
      expect((wildcard.body as TransactionListBody).meta.total).toBe(0);
    });

    it('combine recherche et filtres, et fait porter le total sur les filtres', async () => {
      await seedRows();
      const id = await createTransaction({ counterparty: 'Orange Money', type: 'WITHDRAWAL' });
      await request(app.getHttpServer()).post(`/api/v1/transactions/${id}/approve`).expect(200);

      const filtre = await request(app.getHttpServer())
        .get('/api/v1/transactions?q=Orange&type=WITHDRAWAL&status=APPROVED').expect(200);
      const body = filtre.body as TransactionListBody;
      expect(body.meta.total).toBe(1);
      expect(body.data[0]?.status).toBe('APPROVED');
    });

    it('borne les paramètres de pagination et de recherche au lieu de renvoyer un 500', async () => {
      for (const query of ['page=0', 'page=1e20', 'page=abc', 'limit=0', 'limit=101', `q=${'a'.repeat(101)}`]) {
        const response = await request(app.getHttpServer()).get(`/api/v1/transactions?${query}`).expect(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('nomme le champ fautif dans les détails de validation', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/transactions')
        .send({ type: 'DEPOSIT', amount: '1', currency: 'XAF', counterparty: 'Test', status: 'APPROVED' })
        .expect(400);
      // Le champ était auparavant deviné en découpant le message : on obtenait « property ».
      expect(response.body.error.details).toContainEqual(
        expect.objectContaining({ field: 'status' }),
      );
    });
  });

  it('rolls a failed decision and its history insert back', async () => {
    const id = await createTransaction();
    await installFailingHistoryTrigger();

    const response = await request(app.getHttpServer()).post(`/api/v1/transactions/${id}/approve`).expect(500);
    expect(response.body.error).toMatchObject({
      code: 'INTERNAL_ERROR', message: 'Une erreur inattendue est survenue.',
    });

    await database.query('DROP TRIGGER IF EXISTS test_fail_history ON transaction_status_history');
    await database.query('DROP FUNCTION IF EXISTS test_fail_history()');
    const transaction = await database.getRepository(Transaction).findOneByOrFail({ id });
    expect(transaction.status).toBe('PENDING');
    expect(transaction.decided_at).toBeNull();
    expect(await database.getRepository(TransactionStatusHistory).countBy({ transaction_id: id })).toBe(1);
  });

  it('rolls a failed creation back without inserting a transaction', async () => {
    const beforeCount = await database.getRepository(Transaction).count();
    await installFailingHistoryTrigger();

    const response = await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .send({ type: 'DEPOSIT', amount: '1', currency: 'XAF', counterparty: 'Test partner' })
      .expect(500);
    expect(response.body.error).toMatchObject({
      code: 'INTERNAL_ERROR', message: 'Une erreur inattendue est survenue.',
    });
    expect(await database.getRepository(Transaction).count()).toBe(beforeCount);
  });

  describe('bénéficiaires et rattachement aux transactions', () => {
    it('crée, liste, recherche, modifie et rattache un bénéficiaire à une transaction', async () => {
      const createdBeneficiary = await request(app.getHttpServer())
        .post('/api/v1/beneficiaries')
        .send({
          name: 'Awa Ndiaye',
          channel: 'MOBILE_MONEY',
          accountNumber: '+221 77 412 88 90',
          provider: 'Wave',
          country: 'sn',
          email: 'awa@example.sn',
        })
        .expect(201);
      expect(createdBeneficiary.body.country).toBe('SN');
      const beneficiaryId = (createdBeneficiary.body as { id: string }).id;

      // Doublon exact interdit (409)
      const duplicate = await request(app.getHttpServer())
        .post('/api/v1/beneficiaries')
        .send({
          name: 'awa ndiaye',
          channel: 'MOBILE_MONEY',
          accountNumber: '+221 77 412 88 90',
        })
        .expect(409);
      expect(duplicate.body.error.code).toBe('BENEFICIARY_ALREADY_EXISTS');

      // Crée une transaction en ne passant que beneficiaryId (counterparty déduit côté serveur)
      const createdTx = await request(app.getHttpServer())
        .post('/api/v1/transactions')
        .send({
          type: 'TRANSFER',
          amount: '4500.00',
          currency: 'XOF',
          beneficiaryId,
        })
        .expect(201);
      const txId = (createdTx.body as { id: string }).id;

      const detail = await request(app.getHttpServer()).get(`/api/v1/transactions/${txId}`).expect(200);
      expect(detail.body.counterparty).toBe('Awa Ndiaye');
      expect(detail.body.beneficiaryId).toBe(beneficiaryId);
      expect(detail.body.beneficiary).toMatchObject({
        id: beneficiaryId,
        name: 'Awa Ndiaye',
        channel: 'MOBILE_MONEY',
        accountNumber: '+221 77 412 88 90',
        provider: 'Wave',
      });

      // Liste paginée + compteur de transactions
      const list = await request(app.getHttpServer()).get('/api/v1/beneficiaries?q=Wave').expect(200);
      expect(list.body.meta.total).toBe(1);
      expect(list.body.data[0].transactionsCount).toBe(1);

      // Mise à jour
      const updated = await request(app.getHttpServer())
        .patch(`/api/v1/beneficiaries/${beneficiaryId}`)
        .send({ provider: 'Wave Sénégal', email: '' })
        .expect(200);
      expect(updated.body.provider).toBe('Wave Sénégal');
      expect(updated.body.email).toBeNull();

      // Suppression interdite si rattaché à une transaction (409)
      const inUse = await request(app.getHttpServer()).delete(`/api/v1/beneficiaries/${beneficiaryId}`).expect(409);
      expect(inUse.body.error.code).toBe('BENEFICIARY_IN_USE');
    });

    it('renvoie 404 si beneficiaryId est inconnu et supprime un bénéficiaire libre', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/transactions')
        .send({
          type: 'DEPOSIT',
          amount: '100',
          currency: 'XAF',
          beneficiaryId: '00000000-0000-4000-8000-000000000000',
        })
        .expect(404);

      const created = await request(app.getHttpServer())
        .post('/api/v1/beneficiaries')
        .send({
          name: 'Boutique Akwa',
          channel: 'CASH',
          accountNumber: 'AKWA-001',
        })
        .expect(201);
      const id = (created.body as { id: string }).id;

      await request(app.getHttpServer()).delete(`/api/v1/beneficiaries/${id}`).expect(204);
      await request(app.getHttpServer()).get(`/api/v1/beneficiaries/${id}`).expect(404);
    });
  });
});
