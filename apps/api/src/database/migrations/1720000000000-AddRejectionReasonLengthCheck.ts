import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRejectionReasonLengthCheck1720000000000 implements MigrationInterface {
  name = 'AddRejectionReasonLengthCheck1720000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE transactions
      ADD CONSTRAINT chk_rejection_reason_length
      CHECK (rejection_reason IS NULL OR char_length(btrim(rejection_reason)) BETWEEN 3 AND 255)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE transactions DROP CONSTRAINT IF EXISTS chk_rejection_reason_length`);
  }
}
