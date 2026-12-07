import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ApiError, errorMessage } from '../../../shared/http/api-error';
import { ErrorPanel, SkeletonRows } from '../../../shared/ui/feedback';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { formatDate, formatMoney } from '../../../shared/utils/format';
import { transactionStatuses, transactionTypes, type TransactionStatus, type TransactionType } from '../api/transactions.api';
import { useTransactions } from '../hooks/transactions.hooks';

function positiveInteger(value: string | null, fallback: number): number {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function statusValue(value: string | null): TransactionStatus | '' {
  return transactionStatuses.find((status) => status === value) ?? '';
}

function typeValue(value: string | null): TransactionType | '' {
  return transactionTypes.find((type) => type === value) ?? '';
}

export function TransactionsPage() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const page = positiveInteger(params.get('page'), 1);
  const q = params.get('q') ?? '';
  const status = statusValue(params.get('status'));
  const type = typeValue(params.get('type'));
  const [searchValue, setSearchValue] = useState(q);
  const filters = { page, limit: 10, q, status, type };
  const transactions = useTransactions(filters);
  const data = transactions.data;
  const hasFilters = Boolean(q || status || type);

  useEffect(() => setSearchValue(q), [q]);
  useEffect(() => {
    const timer = setTimeout(() => {
      const normalized = searchValue.trim();
      if (normalized === q) return;
      setParams((current) => {
        const next = new URLSearchParams(current);
        if (normalized) next.set('q', normalized);
        else next.delete('q');
        next.delete('page');
        return next;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchValue, q, setParams]);

  function updateFilter(key: 'status' | 'type', value: string): void {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete('page');
      return next;
    });
  }

  function goToPage(nextPage: number): void {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (nextPage === 1) next.delete('page');
      else next.set('page', String(nextPage));
      return next;
    });
  }

  function clearFilters(): void {
    setSearchValue('');
    setParams({});
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><div className="eyebrow">REGISTRE FINANCIER</div><h1>Transactions</h1><p>Suivez et gérez les opérations de votre espace.</p></div>
        <Link className="button button--primary" to="/transactions/new"><span aria-hidden="true">＋</span> Nouvelle transaction</Link>
      </div>

      <section className="panel transactions-panel" aria-label="Liste des transactions">
        <div className="panel__heading">
          <div><h2>Toutes les opérations</h2><p>Recherchez, filtrez et consultez les mouvements.</p></div>
          {data && <span className="count-pill">{data.meta.total} résultat{data.meta.total === 1 ? '' : 's'}</span>}
        </div>

        <div className="toolbar">
          <label className="search-field">
            <span className="search-field__icon" aria-hidden="true">⌕</span>
            <span className="sr-only">Rechercher une transaction</span>
            <input value={searchValue} onChange={(event) => setSearchValue(event.target.value)} maxLength={100} placeholder="Référence, contrepartie…" />
            {searchValue && <button type="button" className="search-field__clear" aria-label="Effacer la recherche" onClick={() => setSearchValue('')}>×</button>}
          </label>
          <label className="filter-field"><span className="sr-only">Filtrer par statut</span>
            <select value={status} onChange={(event) => updateFilter('status', event.target.value)}>
              <option value="">Tous les statuts</option><option value="PENDING">En attente</option><option value="APPROVED">Approuvée</option><option value="REJECTED">Rejetée</option>
            </select>
          </label>
          <label className="filter-field"><span className="sr-only">Filtrer par type</span>
            <select value={type} onChange={(event) => updateFilter('type', event.target.value)}>
              <option value="">Tous les types</option><option value="DEPOSIT">Dépôt</option><option value="WITHDRAWAL">Retrait</option><option value="TRANSFER">Transfert</option>
            </select>
          </label>
        </div>

        {transactions.isPending && !data && <SkeletonRows rows={7} />}
        {transactions.isError && !data && <ErrorPanel message={errorMessage(transactions.error)} onRetry={() => void transactions.refetch()} />}
        {transactions.isError && data && <div className="inline-error" role="status">Actualisation impossible. Les résultats affichés peuvent être anciens. <button type="button" onClick={() => void transactions.refetch()}>Réessayer</button></div>}

        {data && data.data.length > 0 && (
          <div className={`table-wrap${transactions.isPlaceholderData ? ' table-wrap--updating' : ''}`} aria-busy={transactions.isFetching}>
            <table className="transaction-table">
              <thead><tr><th scope="col">Référence</th><th scope="col">Date</th><th scope="col">Type</th><th scope="col">Contrepartie</th><th scope="col" className="align-right">Montant</th><th scope="col">Statut</th><th scope="col"><span className="sr-only">Détail</span></th></tr></thead>
              <tbody>
                {data.data.map((transaction) => (
                  <tr key={transaction.id}>
                    <td><Link className="reference-link" state={{ backgroundLocation: location }} to={`/transactions/${transaction.id}`}>{transaction.reference}</Link></td>
                    <td className="muted-cell">{formatDate(transaction.createdAt)}</td>
                    <td><span className="type-chip">{transaction.type === 'DEPOSIT' ? 'Dépôt' : transaction.type === 'WITHDRAWAL' ? 'Retrait' : 'Transfert'}</span></td>
                    <td className="counterparty-cell">{transaction.counterparty}</td>
                    <td className="align-right amount-cell">{formatMoney(transaction.amount, transaction.currency)}</td>
                    <td><StatusBadge status={transaction.status} /></td>
                    <td><Link className="row-action" state={{ backgroundLocation: location }} aria-label={`Voir ${transaction.reference}`} to={`/transactions/${transaction.id}`}>↗</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.data.length > 0 && (
          <ul className={`transaction-cards${transactions.isPlaceholderData ? ' transaction-cards--updating' : ''}`} aria-label="Transactions" aria-busy={transactions.isFetching}>
            {data.data.map((transaction) => (
              <li className="transaction-card" key={transaction.id}>
                <div className="transaction-card__top">
                  <div><Link className="reference-link" state={{ backgroundLocation: location }} to={`/transactions/${transaction.id}`}>{transaction.reference}</Link><span className="transaction-card__date">{formatDate(transaction.createdAt)}</span></div>
                  <Link className="transaction-card__open" state={{ backgroundLocation: location }} aria-label={`Ouvrir ${transaction.reference}`} to={`/transactions/${transaction.id}`}>↗</Link>
                </div>
                <div className="transaction-card__main">
                  <div className="transaction-card__party"><strong>{transaction.counterparty}</strong><span>{transaction.type === 'DEPOSIT' ? 'Dépôt' : transaction.type === 'WITHDRAWAL' ? 'Retrait' : 'Transfert'}</span></div>
                  <strong className="transaction-card__amount">{formatMoney(transaction.amount, transaction.currency)}</strong>
                </div>
                <div className="transaction-card__bottom"><StatusBadge status={transaction.status} /><span>{transaction.currency}</span></div>
              </li>
            ))}
          </ul>
        )}

        {data && data.data.length === 0 && (
          <div className="empty-state">
            <span className="empty-state__icon" aria-hidden="true">⌁</span>
            <h2>{hasFilters ? 'Aucun résultat trouvé' : 'Aucune transaction pour le moment'}</h2>
            <p>{hasFilters ? 'Essayez une autre recherche ou modifiez vos filtres.' : 'Les nouvelles opérations apparaîtront dans ce registre.'}</p>
            {hasFilters
              ? <button className="button button--secondary" type="button" onClick={clearFilters}>Réinitialiser les filtres</button>
              : <Link className="button button--primary" to="/transactions/new">Créer une transaction</Link>}
          </div>
        )}

        {data && data.meta.totalPages > 0 && (
          <div className="pagination">
            <span>{data.meta.total} opération{data.meta.total === 1 ? '' : 's'} au total</span>
            <div className="pagination__controls">
              <button className="button button--pagination" type="button" onClick={() => goToPage(page - 1)} disabled={page <= 1 || transactions.isPlaceholderData} aria-label="Page précédente">‹</button>
              <span>Page <strong>{page}</strong> sur <strong>{data.meta.totalPages}</strong></span>
              <button className="button button--pagination" type="button" onClick={() => goToPage(page + 1)} disabled={page >= data.meta.totalPages || transactions.isPlaceholderData} aria-label="Page suivante">›</button>
            </div>
          </div>
        )}
        {data && <span className="sr-only" aria-live="polite">{data.meta.total} transactions chargées.</span>}
      </section>
      {transactions.error instanceof ApiError && transactions.error.requestId && <p className="request-id">Référence de support : {transactions.error.requestId}</p>}
    </div>
  );
}
