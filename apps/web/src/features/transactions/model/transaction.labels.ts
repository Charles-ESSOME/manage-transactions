import {
  transactionStatuses, transactionTypes,
  type TransactionStatus, type TransactionType,
} from '../schemas/transaction.schemas';

/** Source unique des libellés métier : ils étaient auparavant redéfinis dans cinq fichiers. */
export const statusLabels: Record<TransactionStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Rejetée',
};

export const typeLabels: Record<TransactionType, string> = {
  DEPOSIT: 'Dépôt',
  WITHDRAWAL: 'Retrait',
  TRANSFER: 'Transfert',
};

export const typeGlyphs: Record<TransactionType, string> = {
  DEPOSIT: '↓',
  WITHDRAWAL: '↑',
  TRANSFER: '↗',
};

export const statusFilterOptions = [
  { value: '', label: 'Tous les statuts' },
  ...transactionStatuses.map((value) => ({ value, label: statusLabels[value] })),
];

export const typeFilterOptions = [
  { value: '', label: 'Tous les types' },
  ...transactionTypes.map((value) => ({ value, label: typeLabels[value] })),
];
