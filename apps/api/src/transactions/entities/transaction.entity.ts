import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Currency, TransactionStatus, TransactionType } from '../transaction.enums';
import { TransactionStatusHistory } from './transaction-status-history.entity';

@Entity({ name: 'transactions' })
export class Transaction {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ unique: true }) reference!: string;
  @Column({ type: 'enum', enum: TransactionType, enumName: 'transaction_type' }) type!: TransactionType;
  @Column({ type: 'numeric', precision: 18, scale: 2 }) amount!: string;
  @Column({ type: 'char', length: 3 }) currency!: Currency;
  @Column({ type: 'text' }) counterparty!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ type: 'enum', enum: TransactionStatus, enumName: 'transaction_status', default: TransactionStatus.PENDING }) status!: TransactionStatus;
  @Column({ type: 'text', nullable: true }) rejection_reason!: string | null;
  @Column({ type: 'text', nullable: true, unique: true }) idempotency_key!: string | null;
  @CreateDateColumn({ type: 'timestamptz' }) created_at!: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updated_at!: Date;
  @Column({ type: 'timestamptz', nullable: true }) decided_at!: Date | null;
  @OneToMany(() => TransactionStatusHistory, (history) => history.transaction)
  history!: TransactionStatusHistory[];
}
