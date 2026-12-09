import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../../shared/http/api-error';
import { useDocumentTitle } from '../../../shared/hooks/use-document-title';
import { useMediaQuery } from '../../../shared/hooks/use-media-query';
import { ErrorPanel, SkeletonRows } from '../../../shared/ui/feedback';
import {
  ArrowUpRightIcon,
  CloseIcon,
  EditIcon,
  EmptyBoxIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from '../../../shared/ui/icons';
import { SelectField } from '../../../shared/ui/select-field';
import { BeneficiaryFormModal } from '../components/beneficiary-form-modal';
import { useBeneficiaries, useDeleteBeneficiary } from '../hooks/beneficiaries.hooks';
import { channelFilterOptions, channelLabels } from '../model/beneficiary.labels';
import {
  beneficiaryChannels,
  type Beneficiary,
  type BeneficiaryChannel,
} from '../schemas/beneficiary.schemas';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const TABLE_BREAKPOINT = '(min-width: 1200px)';

function positiveInteger(value: string | null, fallback: number): number {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseChannel(value: string | null): BeneficiaryChannel | '' {
  return beneficiaryChannels.find((channel) => channel === value) ?? '';
}

export function BeneficiariesPage() {
  useDocumentTitle('Beneficiaries');
  const [searchParams, setSearchParams] = useSearchParams();
  const showTable = useMediaQuery(TABLE_BREAKPOINT);
  const page = positiveInteger(searchParams.get('page'), 1);
  const q = searchParams.get('q') ?? '';
  const channel = parseChannel(searchParams.get('channel'));
  const [searchValue, setSearchValue] = useState(q);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Beneficiary | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const beneficiaries = useBeneficiaries({ page, limit: PAGE_SIZE, q, channel });
  const deleteMutation = useDeleteBeneficiary();
  const data = beneficiaries.data;
  const hasFilters = Boolean(q.trim() || channel);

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
      }, { replace: true });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [q, searchValue, setSearchParams]);

  function updateChannel(value: string): void {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set('channel', value);
      else next.delete('channel');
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

  function openCreate(): void {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(beneficiary: Beneficiary): void {
    setEditing(beneficiary);
    setModalOpen(true);
  }

  function confirmDelete(id: string): void {
    deleteMutation.mutate(id, {
      onSuccess: () => setConfirmDeleteId(null),
      onError: () => setConfirmDeleteId(null),
    });
  }

  const totalPages = Math.max(data?.meta.totalPages ?? 1, 1);
  const total = data?.meta.total ?? 0;
  const rows = data?.data ?? [];
  const currentPage = data?.meta.page ?? page;
  const pageLimit = data?.meta.limit ?? PAGE_SIZE;
  const startRank = (currentPage - 1) * pageLimit;
  const beyondLastPage = Boolean(data) && rows.length === 0 && total > 0;

  return (
    <div className="page-stack page-stack--list">
      <header className="page-heading">
        <div className="page-heading__copy">
          <div className="eyebrow">BENEFICIARY DIRECTORY</div>
          <h1>Beneficiaries</h1>
          <p>{total} {total === 1 ? 'beneficiary' : 'beneficiaries'} in the directory.</p>
        </div>
        <button className="button button--primary new-transaction" type="button" onClick={openCreate}>
          <PlusIcon size={16} /> New beneficiary
        </button>
      </header>

      <section className="panel transactions-panel" aria-labelledby="beneficiaries-heading">
        <div className="panel__heading">
          <div>
            <h2 id="beneficiaries-heading">Beneficiary directory</h2>
            <p>Create, edit, and select beneficiaries when recording transactions.</p>
          </div>
          {data && <span className="count-pill">{total} result{total === 1 ? '' : 's'}</span>}
        </div>

        <div className="toolbar toolbar--beneficiaries">
          <div className="search-field">
            <span className="search-field__icon" aria-hidden="true">
              <SearchIcon size={17} />
            </span>
            <label className="sr-only" htmlFor="beneficiary-search">Search beneficiaries</label>
            <input
              id="beneficiary-search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              maxLength={100}
              placeholder="Name, account, provider, email…"
              type="search"
            />
            {searchValue && (
              <button className="search-field__clear" type="button" aria-label="Clear search" onClick={() => setSearchValue('')}>
                <CloseIcon size={16} />
              </button>
            )}
          </div>
          <SelectField
            id="beneficiary-channel-filter"
            label="Filter by channel"
            labelClassName="sr-only"
            className="select-field--toolbar"
            value={channel}
            options={channelFilterOptions}
            onChange={updateChannel}
          />
        </div>

        {beneficiaries.isPending && !data && <SkeletonRows rows={6} />}

        {beneficiaries.isError && (
          <ErrorPanel
            message={beneficiaries.error instanceof ApiError ? beneficiaries.error.message : 'An unexpected error occurred.'}
            onRetry={() => void beneficiaries.refetch()}
          />
        )}

        {beneficiaries.isFetching && beneficiaries.isPlaceholderData && (
          <div className="updating-indicator" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" /> Updating the directory…
          </div>
        )}

        {!beneficiaries.isError && data && rows.length > 0 && (showTable ? (
          <div className={`table-wrap${beneficiaries.isPlaceholderData ? ' table-wrap--updating' : ''}`} aria-busy={beneficiaries.isFetching}>
            <table className="transaction-table beneficiary-table">
              <caption className="sr-only">
                Beneficiaries, page {page} of {totalPages}.
              </caption>
              <thead>
                <tr>
                  <th className="col-row-number" scope="col"><span aria-hidden="true">#</span><span className="sr-only">Number</span></th>
                  <th scope="col">Beneficiary</th>
                  <th scope="col">Channel</th>
                  <th scope="col">Account / Number</th>
                  <th scope="col">Provider / Country</th>
                  <th className="align-right" scope="col">Transactions</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item, index) => {
                  const rowNumber = startRank + index + 1;
                  const isConfirming = confirmDeleteId === item.id;
                  return (
                    <tr key={item.id}>
                      <td className="row-number">{rowNumber}</td>
                      <td>
                        <div className="beneficiary-name-cell">
                          <strong>{item.name}</strong>
                          {item.email && <small>{item.email}</small>}
                        </div>
                      </td>
                      <td><span className="type-chip">{channelLabels[item.channel]}</span></td>
                      <td className="mono-cell">{item.accountNumber}</td>
                      <td className="muted-cell">{[item.provider, item.country].filter(Boolean).join(' · ') || '—'}</td>
                      <td className="align-right row-number">{item.transactionsCount}</td>
                      <td>
                        <div className="table-actions">
                          {isConfirming ? (
                            <>
                              <button
                                className="row-action row-action--danger"
                                type="button"
                                disabled={deleteMutation.isPending}
                                onClick={() => confirmDelete(item.id)}
                              >
                                Confirm
                              </button>
                              <button className="row-action" type="button" onClick={() => setConfirmDeleteId(null)}>
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <Link className="row-action" to={`/transactions/new?beneficiaryId=${item.id}`}>
                                Transaction <ArrowUpRightIcon size={13} />
                              </Link>
                              <button
                                className="icon-button"
                                type="button"
                                aria-label={`Edit ${item.name}`}
                                onClick={() => openEdit(item)}
                              >
                                <EditIcon size={15} />
                              </button>
                              <button
                                className="icon-button icon-button--danger"
                                type="button"
                                disabled={item.transactionsCount > 0}
                                title={item.transactionsCount > 0 ? 'Beneficiary is linked to transactions' : `Delete ${item.name}`}
                                aria-label={`Delete ${item.name}`}
                                onClick={() => setConfirmDeleteId(item.id)}
                              >
                                <TrashIcon size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className={`transaction-cards${beneficiaries.isPlaceholderData ? ' transaction-cards--updating' : ''}`} aria-label="Beneficiaries">
            {rows.map((item, index) => {
              const rowNumber = startRank + index + 1;
              const isConfirming = confirmDeleteId === item.id;
              return (
                <li className="beneficiary-card" key={item.id}>
                  <div className="beneficiary-card__top">
                    <div className="beneficiary-card__identity">
                      <span className="transaction-card__index">#{rowNumber}</span>
                      <strong>{item.name}</strong>
                    </div>
                    <span className="type-chip">{channelLabels[item.channel]}</span>
                  </div>
                  <div className="beneficiary-card__account">{item.accountNumber}</div>
                  <div className="beneficiary-card__meta">
                    <span>{[item.provider, item.country, `${item.transactionsCount} tx.`].filter(Boolean).join(' · ')}</span>
                  </div>
                  <div className="beneficiary-card__actions">
                    {isConfirming ? (
                      <>
                        <button
                          className="row-action row-action--danger"
                          type="button"
                          disabled={deleteMutation.isPending}
                          onClick={() => confirmDelete(item.id)}
                        >
                          Confirm deletion
                        </button>
                        <button className="row-action" type="button" onClick={() => setConfirmDeleteId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <Link className="row-action" to={`/transactions/new?beneficiaryId=${item.id}`}>
                          New transaction <ArrowUpRightIcon size={13} />
                        </Link>
                        <button className="row-action" type="button" onClick={() => openEdit(item)}>
                          Edit
                        </button>
                        {item.transactionsCount === 0 && (
                          <button className="row-action row-action--danger" type="button" onClick={() => setConfirmDeleteId(item.id)}>
                            Delete
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ))}

        {!beneficiaries.isError && data && rows.length === 0 && (
          <div className="empty-state">
            <span className="empty-state__icon" aria-hidden="true">
              <EmptyBoxIcon size={24} />
            </span>
            <h2>
              {beyondLastPage
                ? 'This page is no longer available'
                : q.trim()
                  ? `No results for “${q.trim()}”`
                  : channel
                    ? `No ${channelLabels[channel].toLowerCase()} beneficiaries`
                    : 'No beneficiaries yet'}
            </h2>
            <p>
              {beyondLastPage
                ? `There ${totalPages === 1 ? 'is' : 'are'} only ${totalPages} page${totalPages === 1 ? '' : 's'} in the directory.`
                : hasFilters
                  ? 'Try another search or reset the filters.'
                  : 'Save recurring beneficiaries to make transaction entry faster.'}
            </p>
            {beyondLastPage ? (
              <button className="button button--primary" type="button" onClick={() => changePage(totalPages)}>
                Go to page {totalPages}
              </button>
            ) : hasFilters ? (
              <button className="button button--secondary" type="button" onClick={resetFilters}>
                Reset filters
              </button>
            ) : (
              <button className="button button--primary" type="button" onClick={openCreate}>
                Add your first beneficiary
              </button>
            )}
          </div>
        )}

        {!beneficiaries.isError && data && (
          <nav className="pagination" aria-label="Beneficiary pagination">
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

      <BeneficiaryFormModal
        open={modalOpen}
        editing={editing}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
