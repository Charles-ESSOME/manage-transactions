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
  name: z.string().trim().min(2, 'Saisissez au moins 2 caractères.').max(100, '100 caractères maximum.'),
  channel: beneficiaryChannelSchema,
  accountNumber: z.string().trim().min(3, 'Saisissez au moins 3 caractères.').max(64, '64 caractères maximum.'),
  provider: z.string().trim().max(80, '80 caractères maximum.').optional().or(z.literal('')),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => value === '' || /^[A-Z]{2}$/.test(value), 'Code pays ISO à 2 lettres (ex. CM).')
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || z.string().email().safeParse(value).success, 'Saisissez une adresse e-mail valide.')
    .refine((value) => value.length <= 120, '120 caractères maximum.')
    .optional()
    .or(z.literal('')),
  notes: z.string().trim().max(255, '255 caractères maximum.').optional().or(z.literal('')),
});

export type BeneficiaryChannel = z.infer<typeof beneficiaryChannelSchema>;
export type Beneficiary = z.infer<typeof beneficiarySchema>;
export type BeneficiaryPage = z.infer<typeof beneficiaryPageSchema>;
export type CreateBeneficiaryInput = z.infer<typeof createBeneficiarySchema>;
