import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  transactionStatuses, transactionTypes,
  type TransactionStatus, type TransactionType,
} from '../schemas/transaction.schemas';
import { statusFilterOptions, statusLabels, typeFilterOptions, typeLabels } from '../model/transaction.labels';
import { TransactionStatusBadge } from '../components/transaction-status-badge';
import { useTransactions } from '../hooks/transactions.hooks';
import { ApiError } from '../../../shared/http/api-error';
import { ErrorPanel, SkeletonRows } from '../../../shared/ui/feedback';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
  ChevronRightIcon,
  CloseIcon,
  EmptyBoxIcon,
  PlusIcon,
  SearchIcon,
} from '../../../shared/ui/icons';
import { SelectField } from '../../../shared/ui/select-field';
import { useMediaQuery } from '../../../shared/hooks/use-media-query';
import { useDocumentTitle } from '../../../shared/hooks/use-document-title';
import { formatAmount, formatDate } from '../../../shared/utils/format';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
/** Keep in sync with the stylesheet's `@media (min-width: 1200px)` breakpoint. */
const TABLE_BREAKPOINT = '(min-width: 1200px)';

function TypeDirectionIcon({ type }: { type: TransactionType }) {
  if (type === 'DEPOSIT') return <ArrowDownIcon size={18} />;
  if (type === 'WITHDRAWAL') return <ArrowUpIcon size={18} />;
  return <ArrowUpRightIcon size={18} />;
}

function positiveInteger(value: string | null, fallback: number): number {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseStatus(value: string | null): TransactionStatus | '' {
  return transactionStatuses.find((status) => status === value) ?? '';
}

function parseType(value: string | null): TransactionType | '' {
  return transactionTypes.find((type) => type === value) ?? '';
}

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const showTable = useMediaQuery(TABLE_BREAKPOINT);
  const page = positiveInteger(searchParams.get('page'), 1);
  const q = searchParams.get('q') ?? '';
  const status = parseStatus(searchParams.get('status'));
  const type = parseType(searchParams.get('type'));
  const [searchValue, setSearchValue] = useState(q);
  const transactions = useTransactions({ page, limit: PAGE_SIZE, q, status, type });
  const data = transactions.data;
  const hasFilters = Boolean(q.trim() || status || type);

  // This is the root screen, so keep the app title without a redundant page prefix.
  useDocumentTitle();
  useEffect(() => setSearchValue(q), [q]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalized = searchValue.trim();
      if (normalized === q) return;
      // `replace` prevents each keystroke from adding a browser history entry.
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        if (normalized) next.set('q', normalized);
        else next.delete('q');
        next.delete('page');
        return next;
      }, { replace: true });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [q, searchValue, setSearchParams]);

  function updateFilter(key: 'status' | 'type', value: string): void {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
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
  const total = data?.meta.total ?? 0;
  // An out-of-range page is different from an empty ledger or a search with no matches.
  const beyondLastPage = Boolean(data) && data!.data.length === 0 && total > 0;

  const emptyTitle = q.trim()
    ? `No results for “${q.trim()}”`
    : status
      ? `No ${statusLabels[status].toLowerCase()} transactions`
      : type
        ? `No ${typeLabels[type].toLowerCase()} transactions`
        : 'No transactions yet';

  const rows = data?.data ?? [];
  const currentPage = data?.meta.page ?? page;
  const pageLimit = data?.meta.limit ?? PAGE_SIZE;
  const startRank = (currentPage - 1) * pageLimit;

  return (
    <div className="page-stack page-stack--list">
      <header className="page-heading">
        <div className="page-heading__copy">
          <div className="eyebrow">OPERATIONS CONSOLE</div>
          <h1>Transaction queue</h1>
          <p>{total} transaction{total === 1 ? '' : 's'} in the ledger.</p>
        </div>
        <Link className="button button--primary new-transaction" to="/transactions/new">
          <PlusIcon size={16} /> New transaction
        </Link>
      </header>

      <section className="panel transactions-panel" aria-labelledby="transactions-heading">
        <div className="panel__heading">
          <div>
            <h2 id="transactions-heading">Transactions</h2>
            <p>Search and filter transactions, then open one to approve or reject it.</p>
          </div>
          {data && <span className="count-pill">{total} result{total === 1 ? '' : 's'}</span>}
        </div>

        <div className="toolbar">
          <div className="search-field">
            <span className="search-field__icon" aria-hidden="true">
              <SearchIcon size={17} />
            </span>
            <label className="sr-only" htmlFor="transaction-search">Search transactions</label>
            <input
              id="transaction-search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              maxLength={100}
              placeholder="Reference, counterparty…"
              type="search"
            />
            {searchValue && (
              <button className="search-field__clear" type="button" aria-label="Clear search" onClick={() => setSearchValue('')}>
                <CloseIcon size={16} />
              </button>
            )}
          </div>
          <SelectField
            id="transaction-status"
            label="Filter by status"
            labelClassName="sr-only"
            className="select-field--toolbar"
            value={status}
            options={statusFilterOptions}
            onChange={(value) => updateFilter('status', value)}
          />
          <SelectField
            id="transaction-type"
            label="Filter by type"
            labelClassName="sr-only"
            className="select-field--toolbar"
            value={type}
            options={typeFilterOptions}
            onChange={(value) => updateFilter('type', value)}
          />
        </div>

        {transactions.isPending && !data && <SkeletonRows rows={7} />}

        {transactions.isError && (
          <ErrorPanel
            message={transactions.error instanceof ApiError ? transactions.error.message : 'An unexpected error occurred.'}
            onRetry={() => void transactions.refetch()}
          />
        )}

        {transactions.isFetching && transactions.isPlaceholderData && (
          <div className="updating-indicator" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" /> Updating the list…
          </div>
        )}

        {!transactions.isError && data && rows.length > 0 && (showTable ? (
          <div className={`table-wrap${transactions.isPlaceholderData ? ' table-wrap--updating' : ''}`} aria-busy={transactions.isFetching}>
            <table className="transaction-table">
              <caption className="sr-only">
                Transactions, page {page} of {totalPages}, sorted from newest to oldest.
              </caption>
              <thead>
                <tr>
                  <th className="col-row-number" scope="col"><span aria-hidden="true">#</span><span className="sr-only">Number</span></th>
                  <th scope="col">Reference</th>
                  <th scope="col">Date</th>
                  <th scope="col">Type</th>
                  <th scope="col">Counterparty</th>
                  <th className="align-right" scope="col">Amount</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((transaction, index) => {
                  const rowNumber = startRank + index + 1;
                  return (
                    <tr key={transaction.id}>
                      <td className="row-number">{rowNumber}</td>
                      <td><Link className="reference-link" state={{ backgroundLocation: location }} to={`/transactions/${transaction.id}`}>{transaction.reference}</Link></td>
                      <td className="muted-cell">{formatDate(transaction.createdAt)}</td>
                      <td><span className="type-chip">{typeLabels[transaction.type]}</span></td>
                      <td className="counterparty-cell">{transaction.counterparty}</td>
                      <td className="align-right amount-cell">{formatAmount(transaction.amount, transaction.currency)}</td>
                      <td><TransactionStatusBadge status={transaction.status} /></td>
                      <td><Link className="row-action" state={{ backgroundLocation: location }} aria-label={`View details for ${transaction.reference}`} to={`/transactions/${transaction.id}`}>View <ArrowUpRightIcon size={14} /></Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className={`transaction-cards${transactions.isPlaceholderData ? ' transaction-cards--updating' : ''}`} aria-label="Transactions" aria-busy={transactions.isFetching}>
            {rows.map((transaction, index) => {
              const rowNumber = startRank + index + 1;
              return (
                <li key={transaction.id}>
                  <Link className="transaction-card" state={{ backgroundLocation: location }} to={`/transactions/${transaction.id}`}>
                    <span className={`transaction-card__icon transaction-card__icon--${transaction.type.toLowerCase()}`} aria-hidden="true">
                      <TypeDirectionIcon type={transaction.type} />
                    </span>
                    <span className="transaction-card__body">
                      <span className="transaction-card__meta">
                        <span className="transaction-card__meta-left">
                          <span className="transaction-card__index">#{rowNumber}</span>
                          <span className="transaction-card__ref">{transaction.reference}</span>
                        </span>
                        <TransactionStatusBadge status={transaction.status} />
                      </span>
                      <span className="transaction-card__first-line">
                        <strong>{transaction.counterparty}</strong>
                        <b>{formatAmount(transaction.amount, transaction.currency)}</b>
                      </span>
                      <span className="transaction-card__second-line">
                        <span>{typeLabels[transaction.type]} · {formatDate(transaction.createdAt)}</span>
                        <span className="transaction-card__arrow" aria-hidden="true">
                          <ChevronRightIcon size={16} />
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}

        {!transactions.isError && data && rows.length === 0 && (
          <div className="empty-state">
            <span className="empty-state__icon" aria-hidden="true">
              <EmptyBoxIcon size={24} />
            </span>
            <h2>{beyondLastPage ? 'This page is no longer available' : emptyTitle}</h2>
            <p>
              {beyondLastPage
                ? `There ${totalPages === 1 ? 'is' : 'are'} only ${totalPages} page${totalPages === 1 ? '' : 's'} for these results.`
                : hasFilters
                  ? 'Try another search or adjust the filters.'
                  : 'Recorded transactions will appear here.'}
            </p>
            {beyondLastPage
              ? <button className="button button--primary" type="button" onClick={() => changePage(totalPages)}>Go to page {totalPages}</button>
              : hasFilters
                ? <button className="button button--secondary" type="button" onClick={resetFilters}>Reset filters</button>
                : <Link className="button button--primary" to="/transactions/new">Create your first transaction</Link>}
          </div>
        )}

        {!transactions.isError && data && (
          <nav className="pagination" aria-label="Transaction pagination">
            <button className="button button--secondary pagination__button" type="button" onClick={() => changePage(page - 1)} disabled={page <= 1}>
              Previous
            </button>
            <span aria-live="polite">Page <strong>{page}</strong> of <strong>{totalPages}</strong>, {total} result{total === 1 ? '' : 's'}</span>
            <button className="button button--secondary pagination__button" type="button" onClick={() => changePage(page + 1)} disabled={page >= totalPages}>
              Next
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
