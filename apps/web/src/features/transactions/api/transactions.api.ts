import { z } from 'zod';
import { apiRequest } from '../../../shared/http/client';

export const transactionTypes = ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'] as const;
export const transactionStatuses = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export const currencies = ['XAF', 'XOF', 'EUR', 'USD'] as const;

export const createTransactionSchema = z.object({
  type: z.enum(transactionTypes),
  amount: z.string()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Saisissez un montant avec deux décimales au maximum.')
    .refine((value) => /^\d/.test(value) && BigInt(value.replace('.', '')) > 0n, 'Le montant doit être supérieur à zéro.'),
  currency: z.enum(currencies),
  counterparty: z.string().trim().min(2, 'Saisissez au moins 2 caractères.').max(100, '100 caractères maximum.'),
  description: z.string().max(255, '255 caractères maximum.').optional().or(z.literal('')),
}).strict();

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type TransactionType = typeof transactionTypes[number];
export type TransactionStatus = typeof transactionStatuses[number];
export type Currency = typeof currencies[number];

export type TransactionHistory = {
  id: string;
  fromStatus: TransactionStatus | null;
  toStatus: TransactionStatus;
  reason: string | null;
  createdAt: string;
};

export type Transaction = {
  id: string;
  reference: string;
  type: TransactionType;
  amount: string;
  currency: Currency;
  counterparty: string;
  description: string | null;
  status: TransactionStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  decidedAt: string | null;
  history?: TransactionHistory[];
};

export type TransactionPage = {
  data: Transaction[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export type TransactionFilters = {
  page: number;
  limit: number;
  q: string;
  status: TransactionStatus | '';
  type: TransactionType | '';
};

export async function getTransactions(filters: TransactionFilters, signal?: AbortSignal): Promise<TransactionPage> {
  const params = new URLSearchParams({ page: String(filters.page), limit: String(filters.limit) });
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.status) params.set('status', filters.status);
  if (filters.type) params.set('type', filters.type);
  return apiRequest<TransactionPage>(`/transactions?${params.toString()}`, { signal });
}

export function getTransaction(id: string, signal?: AbortSignal): Promise<Transaction> {
  return apiRequest<Transaction>(`/transactions/${encodeURIComponent(id)}`, { signal });
}

export function createTransaction(input: CreateTransactionInput): Promise<Transaction> {
  const { description, ...rest } = input;
  return apiRequest<Transaction>('/transactions', {
    method: 'POST',
    body: { ...rest, ...(description?.trim() ? { description: description.trim() } : {}) },
  });
}

export function decideTransaction(id: string, decision: 'approve' | 'reject', reason?: string): Promise<Transaction> {
  return apiRequest<Transaction>(`/transactions/${encodeURIComponent(id)}/${decision}`, {
    method: 'POST',
    ...(decision === 'reject' ? { body: { reason } } : {}),
  });
}
