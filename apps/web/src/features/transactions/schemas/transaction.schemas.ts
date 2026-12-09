import { z } from 'zod';
import { beneficiaryChannelSchema } from '../../beneficiaries/schemas/beneficiary.schemas';

export const transactionTypes = ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'] as const;
export const transactionStatuses = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export const currencies = ['XAF', 'XOF', 'EUR', 'USD'] as const;
export const transactionTypeSchema = z.enum(transactionTypes);
export const transactionStatusSchema = z.enum(transactionStatuses);
export const currencySchema = z.enum(currencies);

export const transactionBeneficiarySummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  channel: beneficiaryChannelSchema,
  accountNumber: z.string(),
  provider: z.string().nullable(),
});

export const transactionHistorySchema = z.object({
  id: z.string(),
  fromStatus: transactionStatusSchema.nullable(),
  toStatus: transactionStatusSchema,
  reason: z.string().nullable(),
  createdAt: z.string(),
});

export const transactionSchema = z.object({
  id: z.string(),
  reference: z.string(),
  type: transactionTypeSchema,
  amount: z.string(),
  currency: currencySchema,
  counterparty: z.string(),
  beneficiaryId: z.string().nullable().optional(),
  beneficiary: transactionBeneficiarySummarySchema.nullable().optional(),
  description: z.string().nullable(),
  status: transactionStatusSchema,
  rejectionReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  decidedAt: z.string().nullable(),
  history: z.array(transactionHistorySchema).optional(),
});

export const transactionPageSchema = z.object({
  data: z.array(transactionSchema),
  meta: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
  }),
});

export const createdTransactionSchema = z.object({ id: z.string().uuid() });

export const createTransactionSchema = z.object({
  type: transactionTypeSchema,
  amount: z.string()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Saisissez un montant avec deux décimales au maximum.')
    .refine((value) => /^\d/.test(value) && BigInt(value.replace('.', '')) > 0n, 'Le montant doit être supérieur à zéro.'),
  currency: currencySchema,
  beneficiaryId: z.string().uuid().optional(),
  counterparty: z.string().trim().min(2, 'Saisissez au moins 2 caractères.').max(100, '100 caractères maximum.'),
  description: z.string().max(255, '255 caractères maximum.').optional().or(z.literal('')),
}).strict();

export const rejectionReasonSchema = z.string()
  .trim()
  .min(3, 'Le motif doit contenir au moins 3 caractères.')
  .max(255, 'Le motif ne peut pas dépasser 255 caractères.');

export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type TransactionStatus = z.infer<typeof transactionStatusSchema>;
export type Currency = z.infer<typeof currencySchema>;
export type TransactionHistory = z.infer<typeof transactionHistorySchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type TransactionPage = z.infer<typeof transactionPageSchema>;
export type CreatedTransaction = z.infer<typeof createdTransactionSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
