import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Transaction } from '../../transactions/entities/transaction.entity';
import { BeneficiaryChannel } from '../beneficiary.enums';

@Entity({ name: 'beneficiaries' })
export class Beneficiary {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'text' }) name!: string;
  @Column({ type: 'enum', enum: BeneficiaryChannel, enumName: 'beneficiary_channel' }) channel!: BeneficiaryChannel;
  @Column({ type: 'text' }) account_number!: string;
  @Column({ type: 'text', nullable: true }) provider!: string | null;
  @Column({ type: 'char', length: 2, nullable: true }) country!: string | null;
  @Column({ type: 'text', nullable: true }) email!: string | null;
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @CreateDateColumn({ type: 'timestamptz' }) created_at!: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updated_at!: Date;

  @OneToMany(() => Transaction, (transaction) => transaction.beneficiary)
  transactions!: Transaction[];
}
