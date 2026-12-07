import type { TransactionStatus } from '../../features/transactions/api/transactions.api';

const labels: Record<TransactionStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Rejetée',
};

export function StatusBadge({ status }: { status: TransactionStatus }) {
  return <span className={`status status--${status.toLowerCase()}`}><span aria-hidden="true" className="status__dot" />{labels[status]}</span>;
}
