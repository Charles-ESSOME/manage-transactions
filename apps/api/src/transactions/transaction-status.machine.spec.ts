import { canTransition } from './transaction-status.machine';
import { TransactionStatus } from './transaction.enums';

describe('canTransition', () => {
  const statuses = Object.values(TransactionStatus);

  it.each(statuses.flatMap((from) => statuses.map((to) => [from, to] as const)))(
    '%s → %s',
    (from, to) => {
      expect(canTransition(from, to)).toBe(
        from === TransactionStatus.PENDING &&
          (to === TransactionStatus.APPROVED || to === TransactionStatus.REJECTED),
      );
    },
  );
});
