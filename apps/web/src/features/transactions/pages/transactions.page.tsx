import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { type TransactionStatus, transactionStatuses } from '../schemas/transaction.schemas';
import { TransactionStatusBadge } from '../components/transaction-status-badge';
import { useTransactions } from '../hooks/transactions.hooks';
import { ApiError } from '../../../shared/http/api-error';
import { ErrorPanel, SkeletonRows } from '../../../shared/ui/feedback';
import { SelectField } from '../../../shared/ui/select-field';
import { formatAmount, formatDate } from '../../../shared/utils/format';

const PAGE_SIZE = 10;

function positiveInteger(value: string | null, fallback: number): number {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseStatus(value: string | null): TransactionStatus | '' {
  return transactionStatuses.find((status) => status === value) ?? '';
}

const statusLabels: Record<TransactionStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Rejetée',
};
const statusOptions = [
  { value: '', label: 'Tous les statuts' },
  ...transactionStatuses.map((value) => ({ value, label: statusLabels[value] })),
];

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const page = positiveInteger(searchParams.get('page'), 1);
  const q = searchParams.get('q') ?? '';
  const status = parseStatus(searchParams.get('status'));
  const [searchValue, setSearchValue] = useState(q);
  const transactions = useTransactions({ page, limit: PAGE_SIZE, q, status });
  const data = transactions.data;
  const hasFilters = Boolean(q.trim() || status);

  useEffect(() => setSearchValue(q), [q]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalized = searchValue.trim();
      if (normalized === q) return;
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        if (normalized) next.set('q', normalized);
        else next.delete('q');
        next.delete('page');
        return next;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [q, searchValue, setSearchParams]);

  function changeStatus(value: string): void {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set('status', value);
      else next.delete('status');
      next.delete('page');
      return next;
    });
  }

  function changePage(nextPage: number): void {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (nextPage <= 1) next.delete('page');
      else next.set('page', String(nextPage));
      return next;
    });
  }

  function resetFilters(): void {
    setSearchValue('');
    setSearchParams({});
  }

  const totalPages = Math.max(data?.meta.totalPages ?? 1, 1);
  const emptyMessage = q.trim()
    ? `Aucun résultat pour « ${q.trim()} ».`
    : status
      ? `Aucune transaction « ${statusLabels[status]} ».`
      : 'Aucune transaction.';

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div className="page-heading__copy">
          <div className="eyebrow">VOTRE ESPACE EJARA</div>
          <h1>Bonjour 👋</h1>
          <p>Voici les mouvements de votre compte.</p>
        </div>
        <Link className="button button--primary new-transaction" to="/transactions/new">
          <span aria-hidden="true">＋</span> Nouvelle opération
        </Link>
      </header>

      <section className="panel transactions-panel" aria-labelledby="transactions-heading">
        <div className="panel__heading">
          <div>
            <h2 id="transactions-heading">Vos transactions</h2>
            <p>Consultez les mouvements récents de votre compte.</p>
          </div>
          {data && <span className="count-pill">{data.meta.total} résultat{data.meta.total === 1 ? '' : 's'}</span>}
        </div>

        <div className="toolbar">
          <div className="search-field">
            <span className="search-field__icon" aria-hidden="true">⌕</span>
            <label className="sr-only" htmlFor="transaction-search">Rechercher une transaction</label>
            <input
              id="transaction-search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              maxLength={100}
              placeholder="Référence, contrepartie…"
              type="search"
            />
            {searchValue && (
              <button className="search-field__clear" type="button" aria-label="Effacer la recherche" onClick={() => setSearchValue('')}>
                ×
              </button>
            )}
          </div>
          <SelectField
            id="transaction-status"
            label="Filtrer par statut"
            labelClassName="sr-only"
            className="select-field--toolbar"
            value={status}
            options={statusOptions}
            onChange={changeStatus}
          />
        </div>

        {transactions.isPending && !data && <SkeletonRows rows={7} />}

        {transactions.isError && (
          <ErrorPanel
            message={transactions.error instanceof ApiError ? transactions.error.message : 'Une erreur inattendue est survenue.'}
            onRetry={() => void transactions.refetch()}
          />
        )}

        {transactions.isFetching && transactions.isPlaceholderData && (
          <div className="updating-indicator" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" /> Mise à jour de la liste…
          </div>
        )}

        {!transactions.isError && data && data.data.length > 0 && (
          <ul className={`transaction-cards${transactions.isPlaceholderData ? ' transaction-cards--updating' : ''}`} aria-label="Transactions" aria-busy={transactions.isFetching}>
            {data.data.map((transaction, index) => (
              <li key={transaction.id}>
                <Link className="transaction-card" state={{ backgroundLocation: location }} to={`/transactions/${transaction.id}`}>
                  <span className={`transaction-card__icon transaction-card__icon--${transaction.type.toLowerCase()}`} aria-hidden="true">
                    {transaction.type === 'DEPOSIT' ? '↓' : transaction.type === 'WITHDRAWAL' ? '↑' : '↗'}
                  </span>
                  <span className="transaction-card__body">
                    <span className="transaction-card__meta">
                      <span>N° {((page - 1) * PAGE_SIZE) + index + 1}</span>
                      <span>{transaction.reference}</span>
                    </span>
                    <span className="transaction-card__first-line">
                      <strong>{transaction.counterparty}</strong>
                      <b>{formatAmount(transaction.amount, transaction.currency)}</b>
                    </span>
                    <span className="transaction-card__second-line">
                      <span>{transaction.type === 'DEPOSIT' ? 'Dépôt' : transaction.type === 'WITHDRAWAL' ? 'Retrait' : 'Transfert'} · {formatDate(transaction.createdAt)}</span>
                      <span className="transaction-card__arrow" aria-hidden="true">›</span>
                    </span>
                    <span className="transaction-card__status"><TransactionStatusBadge status={transaction.status} /></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {!transactions.isError && data && data.data.length > 0 && (
          <div className={`table-wrap${transactions.isPlaceholderData ? ' table-wrap--updating' : ''}`} aria-busy={transactions.isFetching}>
            <table className="transaction-table">
              <thead>
                <tr>
                  <th scope="col">N°</th>
                  <th scope="col">Référence</th>
                  <th scope="col">Date</th>
                  <th scope="col">Type</th>
                  <th scope="col">Contrepartie</th>
                  <th className="align-right" scope="col">Montant</th>
                  <th scope="col">Statut</th>
                  <th scope="col"><span className="sr-only">Détail</span></th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((transaction, index) => (
                  <tr key={transaction.id}>
                    <td className="row-number">{((page - 1) * PAGE_SIZE) + index + 1}</td>
                    <td><Link className="reference-link" state={{ backgroundLocation: location }} to={`/transactions/${transaction.id}`}>{transaction.reference}</Link></td>
                    <td className="muted-cell">{formatDate(transaction.createdAt)}</td>
                    <td><span className="type-chip">{transaction.type === 'DEPOSIT' ? 'Dépôt' : transaction.type === 'WITHDRAWAL' ? 'Retrait' : 'Transfert'}</span></td>
                    <td className="counterparty-cell">{transaction.counterparty}</td>
                    <td className="align-right amount-cell">{formatAmount(transaction.amount, transaction.currency)}</td>
                    <td><TransactionStatusBadge status={transaction.status} /></td>
                    <td><Link className="row-action" state={{ backgroundLocation: location }} aria-label={`Voir le détail de ${transaction.reference}`} to={`/transactions/${transaction.id}`}>Voir <span aria-hidden="true">↗</span></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!transactions.isError && data && data.data.length === 0 && (
          <div className="empty-state">
            <span className="empty-state__icon" aria-hidden="true">⌁</span>
            <h2>{hasFilters ? emptyMessage : 'Aucune transaction'}</h2>
            <p>{hasFilters ? 'Essayez une autre recherche ou modifiez le filtre.' : 'Les opérations enregistrées apparaîtront ici.'}</p>
            {hasFilters
              ? <button className="button button--secondary" type="button" onClick={resetFilters}>Réinitialiser les filtres</button>
              : <Link className="button button--primary" to="/transactions/new">Nouvelle transaction</Link>}
          </div>
        )}

        {!transactions.isError && data && (
          <nav className="pagination" aria-label="Pagination des transactions" aria-live="polite">
            <button className="button button--secondary pagination__button" type="button" onClick={() => changePage(page - 1)} disabled={page <= 1}>
              Précédent
            </button>
            <span>Page <strong>{page}</strong> sur <strong>{totalPages}</strong>, {data.meta.total} résultat{data.meta.total === 1 ? '' : 's'}</span>
            <button className="button button--secondary pagination__button" type="button" onClick={() => changePage(page + 1)} disabled={page >= totalPages}>
              Suivant
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
