import { beneficiaryChannels, type BeneficiaryChannel } from '../schemas/beneficiary.schemas';

export const channelLabels: Record<BeneficiaryChannel, string> = {
  MOBILE_MONEY: 'Mobile Money',
  BANK: 'Compte bancaire',
  WALLET: 'Portefeuille',
  CASH: 'Espèces',
};

export const channelFilterOptions = [
  { value: '', label: 'Tous les canaux' },
  ...beneficiaryChannels.map((value) => ({ value, label: channelLabels[value] })),
];

export const channelOptions = beneficiaryChannels.map((value) => ({
  value,
  label: channelLabels[value],
}));

export const channelAccountMeta: Record<BeneficiaryChannel, { label: string; placeholder: string; providerPlaceholder: string }> = {
  MOBILE_MONEY: {
    label: 'Numéro Mobile Money',
    placeholder: 'Ex. +237 6 99 12 34 56',
    providerPlaceholder: 'Ex. Orange Money, MTN MoMo, Wave',
  },
  BANK: {
    label: 'IBAN / Numéro de compte',
    placeholder: 'Ex. CM21 1000 5000 0012 3456 7890 123',
    providerPlaceholder: 'Ex. Afriland First Bank, Société Générale',
  },
  WALLET: {
    label: 'Identifiant portefeuille',
    placeholder: 'Ex. EJ-WALLET-88412',
    providerPlaceholder: 'Ex. Ejara Wallet, PayPal',
  },
  CASH: {
    label: 'Référence guichet / pièce',
    placeholder: 'Ex. AGENCE-AKWA-004',
    providerPlaceholder: 'Ex. Guichet Akwa, Point Express',
  },
};

export const countryOptions = [
  { value: '', label: 'Non renseigné' },
  { value: 'CM', label: 'CM — Cameroun' },
  { value: 'CI', label: 'CI — Côte d’Ivoire' },
  { value: 'SN', label: 'SN — Sénégal' },
  { value: 'GA', label: 'GA — Gabon' },
  { value: 'CG', label: 'CG — Congo' },
  { value: 'BJ', label: 'BJ — Bénin' },
  { value: 'TG', label: 'TG — Togo' },
  { value: 'BF', label: 'BF — Burkina Faso' },
  { value: 'FR', label: 'FR — France' },
  { value: 'US', label: 'US — États-Unis' },
];
