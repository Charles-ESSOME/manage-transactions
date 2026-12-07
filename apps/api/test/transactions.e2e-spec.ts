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
    await database.query('TRUNCATE TABLE transaction_status_history, transactions RESTART IDENTITY');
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

  it('rolls a failed decision and its history insert back', async () => {
    const id = await createTransaction();
    await installFailingHistoryTrigger();

    const response = await request(app.getHttpServer()).post(`/api/v1/transactions/${id}/approve`).expect(500);
    expect(response.body.error).toMatchObject({
      code: 'INTERNAL_ERROR', message: 'An unexpected error occurred',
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
      code: 'INTERNAL_ERROR', message: 'An unexpected error occurred',
    });
    expect(await database.getRepository(Transaction).count()).toBe(beforeCount);
  });
});
