import { z } from 'zod';

export const beneficiaryChannels = ['MOBILE_MONEY', 'BANK', 'WALLET', 'CASH'] as const;
export const beneficiaryChannelSchema = z.enum(beneficiaryChannels);

export const beneficiarySchema = z.object({
  id: z.string(),
  name: z.string(),
  channel: beneficiaryChannelSchema,
  accountNumber: z.string(),
  provider: z.string().nullable(),
  country: z.string().nullable(),
  email: z.string().nullable(),
  notes: z.string().nullable(),
  transactionsCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const beneficiaryPageSchema = z.object({
  data: z.array(beneficiarySchema),
  meta: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
  }),
});

export const createBeneficiarySchema = z.object({
  name: z.string().trim().min(2, 'Enter at least 2 characters.').max(100, 'Maximum 100 characters.'),
  channel: beneficiaryChannelSchema,
  accountNumber: z.string().trim().min(3, 'Enter at least 3 characters.').max(64, 'Maximum 64 characters.'),
  provider: z.string().trim().max(80, 'Maximum 80 characters.').optional().or(z.literal('')),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => value === '' || /^[A-Z]{2}$/.test(value), 'Enter a 2-letter ISO country code (e.g. CM).')
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || z.string().email().safeParse(value).success, 'Enter a valid email address.')
    .refine((value) => value.length <= 120, 'Maximum 120 characters.')
    .optional()
    .or(z.literal('')),
  notes: z.string().trim().max(255, 'Maximum 255 characters.').optional().or(z.literal('')),
});

export type BeneficiaryChannel = z.infer<typeof beneficiaryChannelSchema>;
export type Beneficiary = z.infer<typeof beneficiarySchema>;
export type BeneficiaryPage = z.infer<typeof beneficiaryPageSchema>;
export type CreateBeneficiaryInput = z.infer<typeof createBeneficiarySchema>;
