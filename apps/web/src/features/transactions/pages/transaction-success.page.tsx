import { Link, useLocation, useParams } from 'react-router-dom';
import { formatAmount } from '../../../shared/utils/format';
import { useTransaction } from '../hooks/transactions.hooks';
import type { Currency, TransactionType } from '../schemas/transaction.schemas';
import { typeLabels } from '../model/transaction.labels';
import { useDocumentTitle } from '../../../shared/hooks/use-document-title';

type SuccessDraft = {
  amount: string;
  currency: Currency;
  type: TransactionType;
  counterparty: string;
};

type SuccessLocationState = { draft?: SuccessDraft } | null;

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
  useDocumentTitle('Transaction recorded');

  return (
    <section className="success-page panel" aria-labelledby="success-title" aria-live="polite">
      <div className="success-mark" role="img" aria-label="Transaction created successfully">
        <svg viewBox="0 0 72 72" aria-hidden="true">
          <circle className="success-mark__circle" cx="36" cy="36" r="32" />
          <path className="success-mark__check" d="m21 37 10 10 21-23" />
        </svg>
      </div>
      <span className="eyebrow">TRANSACTION RECORDED</span>
      <h1 id="success-title">All set!</h1>
      <p className="success-page__lead">Your transaction has been created and added to the ledger.</p>

      {(amount && currency) && (
        <div className="success-summary">
          <span>Amount</span>
          <strong>{formatAmount(amount, currency)}</strong>
          {counterparty && <small>{counterparty}</small>}
          {type && <span className="type-chip">{typeLabels[type]}</span>}
        </div>
      )}

      {transaction?.reference && <p className="success-reference">Reference <strong>{transaction.reference}</strong></p>}
      {!draft && transactionQuery.isError && <p className="success-page__hint">The transaction is recorded, but its details are temporarily unavailable.</p>}

      <div className="success-page__actions">
        <Link className="button button--primary" to={`/transactions/${id}`}>View details</Link>
        <Link className="button button--secondary" to="/transactions">Back to transactions</Link>
      </div>
    </section>
  );
}
