import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env';
import { Transaction } from '../transactions/entities/transaction.entity';
import { TransactionStatusHistory } from '../transactions/entities/transaction-status-history.entity';

loadEnv({ path: '../../.env' });
const env = validateEnv(process.env);

export default new DataSource({
  type: 'postgres',
  url: env.DATABASE_URL,
  entities: [Transaction, TransactionStatusHistory],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
});
