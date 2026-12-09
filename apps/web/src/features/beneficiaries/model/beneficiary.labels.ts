import { beneficiaryChannels, type BeneficiaryChannel } from '../schemas/beneficiary.schemas';

export const channelLabels: Record<BeneficiaryChannel, string> = {
  MOBILE_MONEY: 'Mobile money',
  BANK: 'Bank account',
  WALLET: 'Wallet',
  CASH: 'Cash',
};

export const channelFilterOptions = [
  { value: '', label: 'All channels' },
  ...beneficiaryChannels.map((value) => ({ value, label: channelLabels[value] })),
];

export const channelOptions = beneficiaryChannels.map((value) => ({
  value,
  label: channelLabels[value],
}));

export const channelAccountMeta: Record<BeneficiaryChannel, { label: string; placeholder: string; providerPlaceholder: string }> = {
  MOBILE_MONEY: {
    label: 'Mobile money number',
    placeholder: 'e.g. +237 6 99 12 34 56',
    providerPlaceholder: 'e.g. Orange Money, MTN MoMo, Wave',
  },
  BANK: {
    label: 'IBAN / Account number',
    placeholder: 'e.g. CM21 1000 5000 0012 3456 7890 123',
    providerPlaceholder: 'e.g. Afriland First Bank, Société Générale',
  },
  WALLET: {
    label: 'Wallet ID',
    placeholder: 'e.g. EJ-WALLET-88412',
    providerPlaceholder: 'e.g. Ejara Wallet, PayPal',
  },
  CASH: {
    label: 'Branch / document reference',
    placeholder: 'e.g. AKWA-BRANCH-004',
    providerPlaceholder: 'e.g. Akwa branch, Express Point',
  },
};

export const countryOptions = [
  { value: '', label: 'Not specified' },
  { value: 'CM', label: 'CM — Cameroon' },
  { value: 'CI', label: 'CI — Côte d’Ivoire' },
  { value: 'SN', label: 'SN — Senegal' },
  { value: 'GA', label: 'GA — Gabon' },
  { value: 'CG', label: 'CG — Congo' },
  { value: 'BJ', label: 'BJ — Benin' },
  { value: 'TG', label: 'TG — Togo' },
  { value: 'BF', label: 'BF — Burkina Faso' },
  { value: 'FR', label: 'FR — France' },
  { value: 'US', label: 'US — United States' },
];
