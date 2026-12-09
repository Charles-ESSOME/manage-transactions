import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBeneficiaries1730000000000 implements MigrationInterface {
  name = 'CreateBeneficiaries1730000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE beneficiary_channel AS ENUM ('MOBILE_MONEY','BANK','WALLET','CASH')`);
    await queryRunner.query(`CREATE TABLE beneficiaries (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
      channel beneficiary_channel NOT NULL,
      account_number text NOT NULL CHECK (char_length(btrim(account_number)) BETWEEN 3 AND 64),
      provider text CHECK (provider IS NULL OR char_length(btrim(provider)) <= 80),
      country char(2) CHECK (country IS NULL OR country ~ '^[A-Z]{2}$'),
      email text CHECK (email IS NULL OR char_length(btrim(email)) <= 120),
      notes text CHECK (notes IS NULL OR char_length(btrim(notes)) <= 255),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX idx_beneficiaries_unique_account ON beneficiaries (lower(btrim(name)), channel, lower(btrim(account_number)))`,
    );
    await queryRunner.query(`CREATE INDEX idx_beneficiaries_created ON beneficiaries (created_at DESC, id DESC)`);
    await queryRunner.query(`ALTER TABLE transactions ADD COLUMN beneficiary_id uuid REFERENCES beneficiaries(id) ON DELETE RESTRICT`);
    await queryRunner.query(`CREATE INDEX idx_transactions_beneficiary ON transactions (beneficiary_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_transactions_beneficiary`);
    await queryRunner.query(`ALTER TABLE transactions DROP COLUMN IF EXISTS beneficiary_id`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_beneficiaries_created`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_beneficiaries_unique_account`);
    await queryRunner.query(`DROP TABLE IF EXISTS beneficiaries`);
    await queryRunner.query(`DROP TYPE IF EXISTS beneficiary_channel`);
  }
}
