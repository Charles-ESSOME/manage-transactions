import { apiRequest, parseApiPayload } from '../../../shared/http/client';
import {
  beneficiaryPageSchema,
  beneficiarySchema,
  createBeneficiarySchema,
  type Beneficiary,
  type BeneficiaryChannel,
  type BeneficiaryPage,
  type CreateBeneficiaryInput,
} from '../schemas/beneficiary.schemas';

export type BeneficiaryFilters = {
  page: number;
  limit: number;
  q: string;
  channel?: BeneficiaryChannel | '';
};

export async function getBeneficiaries(filters: BeneficiaryFilters, signal?: AbortSignal): Promise<BeneficiaryPage> {
  const params = new URLSearchParams({ page: String(filters.page), limit: String(filters.limit) });
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.channel) params.set('channel', filters.channel);
  const result: unknown = await apiRequest(`/beneficiaries?${params.toString()}`, { signal });
  return parseApiPayload(beneficiaryPageSchema, result);
}

export async function getBeneficiary(id: string, signal?: AbortSignal): Promise<Beneficiary> {
  const result: unknown = await apiRequest(`/beneficiaries/${encodeURIComponent(id)}`, { signal });
  return parseApiPayload(beneficiarySchema, result);
}

export async function createBeneficiary(input: CreateBeneficiaryInput): Promise<Beneficiary> {
  const parsed = createBeneficiarySchema.parse(input);
  const result: unknown = await apiRequest('/beneficiaries', {
    method: 'POST',
    body: {
      name: parsed.name,
      channel: parsed.channel,
      accountNumber: parsed.accountNumber,
      ...(parsed.provider ? { provider: parsed.provider } : {}),
      ...(parsed.country ? { country: parsed.country } : {}),
      ...(parsed.email ? { email: parsed.email } : {}),
      ...(parsed.notes ? { notes: parsed.notes } : {}),
    },
  });
  return parseApiPayload(beneficiarySchema, result);
}

export async function updateBeneficiary(id: string, input: CreateBeneficiaryInput): Promise<Beneficiary> {
  const parsed = createBeneficiarySchema.parse(input);
  const result: unknown = await apiRequest(`/beneficiaries/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: {
      name: parsed.name,
      channel: parsed.channel,
      accountNumber: parsed.accountNumber,
      provider: parsed.provider ?? '',
      country: parsed.country ?? '',
      email: parsed.email ?? '',
      notes: parsed.notes ?? '',
    },
  });
  return parseApiPayload(beneficiarySchema, result);
}

export async function deleteBeneficiary(id: string): Promise<void> {
  await apiRequest(`/beneficiaries/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
