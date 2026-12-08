import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { TransactionStatus } from '../transaction.enums';
import { Transaction } from './transaction.entity';

@Entity({ name: 'transaction_status_history' })
export class TransactionStatusHistory {
  @PrimaryGeneratedColumn({ type: 'bigint' }) id!: string;
  @Column({ type: 'uuid' }) transaction_id!: string;
  @ManyToOne(() => Transaction, (transaction) => transaction.history, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'transaction_id' }) transaction!: Relation<Transaction>;
  @Column({ type: 'enum', enum: TransactionStatus, enumName: 'transaction_status', nullable: true }) from_status!: TransactionStatus | null;
  @Column({ type: 'enum', enum: TransactionStatus, enumName: 'transaction_status' }) to_status!: TransactionStatus;
  @Column({ type: 'text', nullable: true }) reason!: string | null;
  @CreateDateColumn({ type: 'timestamptz' }) created_at!: Date;
}
