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
  useDocumentTitle('Bénéficiaires');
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
          <div className="eyebrow">ANNUAIRE TIERS</div>
          <h1>Bénéficiaires</h1>
          <p>{total} bénéficiaire{total === 1 ? '' : 's'} enregistré{total === 1 ? '' : 's'}.</p>
        </div>
        <button className="button button--primary new-transaction" type="button" onClick={openCreate}>
          <PlusIcon size={16} /> Nouveau bénéficiaire
        </button>
      </header>

      <section className="panel transactions-panel" aria-labelledby="beneficiaries-heading">
        <div className="panel__heading">
          <div>
            <h2 id="beneficiaries-heading">Répertoire des bénéficiaires</h2>
            <p>Créez, modifiez et sélectionnez vos bénéficiaires lors des opérations.</p>
          </div>
          {data && <span className="count-pill">{total} résultat{total === 1 ? '' : 's'}</span>}
        </div>

        <div className="toolbar toolbar--beneficiaries">
          <div className="search-field">
            <span className="search-field__icon" aria-hidden="true">
              <SearchIcon size={17} />
            </span>
            <label className="sr-only" htmlFor="beneficiary-search">Rechercher un bénéficiaire</label>
            <input
              id="beneficiary-search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              maxLength={100}
              placeholder="Nom, compte, opérateur, e-mail…"
              type="search"
            />
            {searchValue && (
              <button className="search-field__clear" type="button" aria-label="Effacer la recherche" onClick={() => setSearchValue('')}>
                <CloseIcon size={16} />
              </button>
            )}
          </div>
          <SelectField
            id="beneficiary-channel-filter"
            label="Filtrer par canal"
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
            message={beneficiaries.error instanceof ApiError ? beneficiaries.error.message : 'Une erreur inattendue est survenue.'}
            onRetry={() => void beneficiaries.refetch()}
          />
        )}

        {beneficiaries.isFetching && beneficiaries.isPlaceholderData && (
          <div className="updating-indicator" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" /> Mise à jour du répertoire…
          </div>
        )}

        {!beneficiaries.isError && data && rows.length > 0 && (showTable ? (
          <div className={`table-wrap${beneficiaries.isPlaceholderData ? ' table-wrap--updating' : ''}`} aria-busy={beneficiaries.isFetching}>
            <table className="transaction-table beneficiary-table">
              <caption className="sr-only">
                Bénéficiaires, page {page} sur {totalPages}.
              </caption>
              <thead>
                <tr>
                  <th className="col-row-number" scope="col"><span aria-hidden="true">#</span><span className="sr-only">Numéro</span></th>
                  <th scope="col">Bénéficiaire</th>
                  <th scope="col">Canal</th>
                  <th scope="col">Compte / Numéro</th>
                  <th scope="col">Opérateur / Pays</th>
                  <th className="align-right" scope="col">Opérations</th>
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
                                Confirmer
                              </button>
                              <button className="row-action" type="button" onClick={() => setConfirmDeleteId(null)}>
                                Annuler
                              </button>
                            </>
                          ) : (
                            <>
                              <Link className="row-action" to={`/transactions/new?beneficiaryId=${item.id}`}>
                                Opération <ArrowUpRightIcon size={13} />
                              </Link>
                              <button
                                className="icon-button"
                                type="button"
                                aria-label={`Modifier ${item.name}`}
                                onClick={() => openEdit(item)}
                              >
                                <EditIcon size={15} />
                              </button>
                              <button
                                className="icon-button icon-button--danger"
                                type="button"
                                disabled={item.transactionsCount > 0}
                                title={item.transactionsCount > 0 ? 'Bénéficiaire rattaché à des transactions' : `Supprimer ${item.name}`}
                                aria-label={`Supprimer ${item.name}`}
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
          <ul className={`transaction-cards${beneficiaries.isPlaceholderData ? ' transaction-cards--updating' : ''}`} aria-label="Bénéficiaires">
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
                    <span>{[item.provider, item.country, `${item.transactionsCount} op.`].filter(Boolean).join(' · ')}</span>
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
                          Confirmer la suppression
                        </button>
                        <button className="row-action" type="button" onClick={() => setConfirmDeleteId(null)}>
                          Annuler
                        </button>
                      </>
                    ) : (
                      <>
                        <Link className="row-action" to={`/transactions/new?beneficiaryId=${item.id}`}>
                          Nouvelle opération <ArrowUpRightIcon size={13} />
                        </Link>
                        <button className="row-action" type="button" onClick={() => openEdit(item)}>
                          Modifier
                        </button>
                        {item.transactionsCount === 0 && (
                          <button className="row-action row-action--danger" type="button" onClick={() => setConfirmDeleteId(item.id)}>
                            Supprimer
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
                ? 'Cette page n’existe plus'
                : q.trim()
                  ? `Aucun résultat pour « ${q.trim()} »`
                  : channel
                    ? `Aucun bénéficiaire « ${channelLabels[channel]} »`
                    : 'Aucun bénéficiaire'}
            </h2>
            <p>
              {beyondLastPage
                ? `Le répertoire ne compte que ${totalPages} page${totalPages === 1 ? '' : 's'}.`
                : hasFilters
                  ? 'Essayez une autre recherche ou réinitialisez les filtres.'
                  : 'Enregistrez vos bénéficiaires récurrents pour accélérer la saisie des transactions.'}
            </p>
            {beyondLastPage ? (
              <button className="button button--primary" type="button" onClick={() => changePage(totalPages)}>
                Aller à la page {totalPages}
              </button>
            ) : hasFilters ? (
              <button className="button button--secondary" type="button" onClick={resetFilters}>
                Réinitialiser les filtres
              </button>
            ) : (
              <button className="button button--primary" type="button" onClick={openCreate}>
                Nouveau bénéficiaire
              </button>
            )}
          </div>
        )}

        {!beneficiaries.isError && data && (
          <nav className="pagination" aria-label="Pagination des bénéficiaires">
            <button className="button button--secondary pagination__button" type="button" onClick={() => changePage(page - 1)} disabled={page <= 1}>
              Précédent
            </button>
            <span aria-live="polite">Page <strong>{page}</strong> sur <strong>{totalPages}</strong>, {total} résultat{total === 1 ? '' : 's'}</span>
            <button className="button button--secondary pagination__button" type="button" onClick={() => changePage(page + 1)} disabled={page >= totalPages}>
              Suivant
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
