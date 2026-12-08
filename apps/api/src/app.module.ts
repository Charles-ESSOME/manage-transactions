import { APP_GUARD } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';
import { validateEnv } from './config/env';
import { HealthController } from './health.controller';
import { Transaction } from './transactions/entities/transaction.entity';
import { TransactionStatusHistory } from './transactions/entities/transaction-status-history.entity';
import { TransactionsModule } from './transactions/transactions.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../../.env',
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([{
      ttl: 60_000,
      limit: 120,
      skipIf: () => process.env.NODE_ENV === 'test',
    }]),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): DataSourceOptions => ({
        type: 'postgres', url: config.getOrThrow<string>('DATABASE_URL'),
        entities: [Transaction, TransactionStatusHistory], synchronize: false,
      }),
    }),
    TransactionsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
