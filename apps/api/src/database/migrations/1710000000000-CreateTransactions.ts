import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTransactions1710000000000 implements MigrationInterface {
  name = 'CreateTransactions1710000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
    await queryRunner.query(`CREATE TYPE transaction_type AS ENUM ('DEPOSIT','WITHDRAWAL','TRANSFER')`);
    await queryRunner.query(`CREATE TYPE transaction_status AS ENUM ('PENDING','APPROVED','REJECTED')`);
    await queryRunner.query(`CREATE SEQUENCE transaction_reference_seq`);
    await queryRunner.query(`CREATE TABLE transactions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      reference text NOT NULL DEFAULT 'TXN-' || lpad(nextval('transaction_reference_seq')::text, 8, '0') UNIQUE,
      type transaction_type NOT NULL,
      amount numeric(18,2) NOT NULL CHECK (amount > 0),
      currency char(3) NOT NULL CHECK (currency IN ('XAF','XOF','EUR','USD')),
      counterparty text NOT NULL CHECK (char_length(counterparty) BETWEEN 2 AND 100),
      description text CHECK (char_length(description) <= 255),
      status transaction_status NOT NULL DEFAULT 'PENDING',
      rejection_reason text,
      idempotency_key text UNIQUE,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      decided_at timestamptz,
      CONSTRAINT chk_decided_consistency CHECK ((status = 'PENDING' AND decided_at IS NULL) OR (status <> 'PENDING' AND decided_at IS NOT NULL)),
      CONSTRAINT chk_rejection_reason CHECK ((status = 'REJECTED' AND rejection_reason IS NOT NULL) OR (status <> 'REJECTED' AND rejection_reason IS NULL))
    )`);
    await queryRunner.query(`CREATE TABLE transaction_status_history (
      id bigserial PRIMARY KEY,
      transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
      from_status transaction_status,
      to_status transaction_status NOT NULL,
      reason text,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(`CREATE INDEX idx_transactions_created ON transactions (created_at DESC, id DESC)`);
    await queryRunner.query(`CREATE INDEX idx_transactions_status_created ON transactions (status, created_at DESC)`);
    await queryRunner.query(`CREATE INDEX idx_history_transaction ON transaction_status_history (transaction_id, created_at)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_history_transaction`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_transactions_status_created`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_transactions_created`);
    await queryRunner.query(`DROP TABLE IF EXISTS transaction_status_history`);
    await queryRunner.query(`DROP TABLE IF EXISTS transactions`);
    await queryRunner.query(`DROP SEQUENCE IF EXISTS transaction_reference_seq`);
    await queryRunner.query(`DROP TYPE IF EXISTS transaction_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS transaction_type`);
  }
}
