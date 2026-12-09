import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env';
import { Beneficiary } from '../beneficiaries/entities/beneficiary.entity';
import { Transaction } from '../transactions/entities/transaction.entity';
import { TransactionStatusHistory } from '../transactions/entities/transaction-status-history.entity';

loadEnv({ path: '../../.env' });
const env = validateEnv(process.env);

export default new DataSource({
  type: 'postgres',
  url: env.DATABASE_URL,
  entities: [Beneficiary, Transaction, TransactionStatusHistory],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
});
