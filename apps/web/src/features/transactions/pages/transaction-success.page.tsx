import { Link, useLocation, useParams } from 'react-router-dom';
import { formatAmount } from '../../../shared/utils/format';
import { useTransaction } from '../hooks/transactions.hooks';
import type { Currency, TransactionType } from '../schemas/transaction.schemas';

type SuccessDraft = {
  amount: string;
  currency: Currency;
  type: TransactionType;
  counterparty: string;
};

type SuccessLocationState = { draft?: SuccessDraft } | null;

function transactionTypeLabel(type: TransactionType): string {
  if (type === 'DEPOSIT') return 'Dépôt';
  if (type === 'WITHDRAWAL') return 'Retrait';
  return 'Transfert';
}

export function TransactionSuccessPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const state = location.state as SuccessLocationState;
  const transactionQuery = useTransaction(id);
  const transaction = transactionQuery.data;
  const draft = state?.draft;
  const amount = transaction?.amount ?? draft?.amount;
  const currency = transaction?.currency ?? draft?.currency;
  const counterparty = transaction?.counterparty ?? draft?.counterparty;
  const type = transaction?.type ?? draft?.type;

  return (
    <section className="success-page panel" aria-labelledby="success-title" aria-live="polite">
      <div className="success-mark" role="img" aria-label="Transaction créée avec succès">
        <svg viewBox="0 0 72 72" aria-hidden="true">
          <circle className="success-mark__circle" cx="36" cy="36" r="32" />
          <path className="success-mark__check" d="m21 37 10 10 21-23" />
        </svg>
      </div>
      <span className="eyebrow">OPÉRATION ENREGISTRÉE</span>
      <h1 id="success-title">C’est bien noté !</h1>
      <p className="success-page__lead">Votre transaction a été créée et ajoutée au registre.</p>

      {(amount && currency) && (
        <div className="success-summary">
          <span>Montant</span>
          <strong>{formatAmount(amount, currency)}</strong>
          {counterparty && <small>{counterparty}</small>}
          {type && <span className="type-chip">{transactionTypeLabel(type)}</span>}
        </div>
      )}

      {transaction?.reference && <p className="success-reference">Référence <strong>{transaction.reference}</strong></p>}
      {!draft && transactionQuery.isError && <p className="success-page__hint">La transaction est enregistrée. Son détail est momentanément indisponible.</p>}

      <div className="success-page__actions">
        <Link className="button button--primary" to={`/transactions/${id}`}>Voir le détail</Link>
        <Link className="button button--secondary" to="/transactions">Retour aux transactions</Link>
      </div>
    </section>
  );
}
