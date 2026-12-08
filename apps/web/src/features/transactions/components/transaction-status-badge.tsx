import type { TransactionStatus } from '../schemas/transaction.schemas';

const labels: Record<TransactionStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Rejetée',
};

export function TransactionStatusBadge({ status }: { status: TransactionStatus }) {
  return (
    <span className={`status status--${status.toLowerCase()}`}>
      <span aria-hidden="true" className="status__dot" />
      {labels[status]}
    </span>
  );
}
