import { TransactionStatus } from './transaction.enums';

/**
 * Seule source de vérité des transitions autorisées.
 * `APPROVED` et `REJECTED` sont terminaux : aucune sortie, pas même vers eux-mêmes.
 */
export function canTransition(from: TransactionStatus, to: TransactionStatus): boolean {
  return from === TransactionStatus.PENDING &&
    (to === TransactionStatus.APPROVED || to === TransactionStatus.REJECTED);
}

/**
 * Statuts depuis lesquels `target` est atteignable.
 * Utilisé pour construire la clause `WHERE` de la mise à jour conditionnelle : la règle métier
 * et le verrou SQL ne peuvent donc pas diverger si la machine évolue.
 */
export function sourceStatusesFor(target: TransactionStatus): TransactionStatus[] {
  return Object.values(TransactionStatus).filter((from) => canTransition(from, target));
}
