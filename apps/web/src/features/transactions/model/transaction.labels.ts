import {
  transactionStatuses, transactionTypes,
  type TransactionStatus, type TransactionType,
} from '../schemas/transaction.schemas';

/** Single source for transaction labels. */
export const statusLabels: Record<TransactionStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export const typeLabels: Record<TransactionType, string> = {
  DEPOSIT: 'Deposit',
  WITHDRAWAL: 'Withdrawal',
  TRANSFER: 'Transfer',
};

export const statusFilterOptions = [
  { value: '', label: 'All statuses' },
  ...transactionStatuses.map((value) => ({ value, label: statusLabels[value] })),
];

export const typeFilterOptions = [
  { value: '', label: 'All types' },
  ...transactionTypes.map((value) => ({ value, label: typeLabels[value] })),
];
