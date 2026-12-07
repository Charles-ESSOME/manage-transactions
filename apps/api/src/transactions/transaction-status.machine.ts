import { TransactionStatus } from './transaction.enums';

export function canTransition(from: TransactionStatus, to: TransactionStatus): boolean {
  return from === TransactionStatus.PENDING &&
    (to === TransactionStatus.APPROVED || to === TransactionStatus.REJECTED);
}
