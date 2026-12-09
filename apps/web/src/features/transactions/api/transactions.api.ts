import { apiRequest, parseApiPayload } from '../../../shared/http/client';
import {
  createTransactionSchema,
  createdTransactionSchema,
  transactionPageSchema,
  transactionSchema,
  type CreateTransactionInput,
  type CreatedTransaction,
  type Transaction,
  type TransactionPage,
  type TransactionStatus,
  type TransactionType,
} from '../schemas/transaction.schemas';

export { transactionStatuses, transactionTypes, currencies } from '../schemas/transaction.schemas';
export { createTransactionSchema } from '../schemas/transaction.schemas';
export type {
  CreateTransactionInput,
  CreatedTransaction,
  Currency,
  Transaction,
  TransactionHistory,
  TransactionPage,
  TransactionStatus,
  TransactionType,
} from '../schemas/transaction.schemas';

export type TransactionFilters = {
  page: number;
  limit: number;
  q: string;
  status: TransactionStatus | '';
  type?: TransactionType | '';
};

export async function getTransactions(filters: TransactionFilters, signal?: AbortSignal): Promise<TransactionPage> {
  const params = new URLSearchParams({ page: String(filters.page), limit: String(filters.limit) });
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.status) params.set('status', filters.status);
  if (filters.type) params.set('type', filters.type);
  const result: unknown = await apiRequest(`/transactions?${params.toString()}`, { signal });
  return parseApiPayload(transactionPageSchema, result);
}

export async function getTransaction(id: string, signal?: AbortSignal): Promise<Transaction> {
  const result: unknown = await apiRequest(`/transactions/${encodeURIComponent(id)}`, { signal });
  return parseApiPayload(transactionSchema, result);
}

export async function createTransaction(input: CreateTransactionInput, idempotencyKey: string): Promise<CreatedTransaction> {
  const { description, beneficiaryId, ...rest } = createTransactionSchema.parse(input);
  const result: unknown = await apiRequest('/transactions', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: {
      ...rest,
      ...(beneficiaryId ? { beneficiaryId } : {}),
      ...(description?.trim() ? { description: description.trim() } : {}),
    },
  });
  return parseApiPayload(createdTransactionSchema, result);
}

export async function decideTransaction(id: string, decision: 'approve' | 'reject', reason?: string): Promise<Transaction> {
  const result: unknown = await apiRequest(`/transactions/${encodeURIComponent(id)}/${decision}`, {
    method: 'POST',
    ...(decision === 'reject' ? { body: { reason } } : {}),
  });
  return parseApiPayload(transactionSchema, result);
}
