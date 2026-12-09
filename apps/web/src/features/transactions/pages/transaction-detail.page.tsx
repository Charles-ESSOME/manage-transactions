import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, errorMessage } from '../../../shared/http/api-error';
import { ErrorPanel } from '../../../shared/ui/feedback';
import { AlertIcon, ArrowLeftIcon, CheckIcon, CloseIcon, EmptyBoxIcon } from '../../../shared/ui/icons';
import { TransactionStatusBadge } from '../components/transaction-status-badge';
import { useToast } from '../../../shared/ui/toast';
import { formatAmount, formatDate } from '../../../shared/utils/format';
import { rejectionReasonSchema } from '../schemas/transaction.schemas';
import { statusLabels, typeLabels } from '../model/transaction.labels';
import { channelLabels } from '../../beneficiaries/model/beneficiary.labels';
import { useDocumentTitle } from '../../../shared/hooks/use-document-title';
import { useApproveTransaction, useRejectTransaction, useTransaction } from '../hooks/transactions.hooks';

function DetailModal({
  children,
  decisionOpen,
  processing,
  onCancelDecision,
}: {
  children: ReactNode;
  decisionOpen: boolean;
  processing: boolean;
  onCancelDecision: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      className="detail-modal"
      ref={dialogRef}
      aria-labelledby="detail-title"
      onCancel={(event) => {
        if (decisionOpen) {
          event.preventDefault();
          if (!processing) onCancelDecision();
          return;
        }
        event.preventDefault();
        navigate(-1);
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        if (decisionOpen && !processing) onCancelDecision();
        else if (decisionOpen) return;
        else navigate(-1);
      }}
    >
      {children}
    </dialog>
  );
}

export function TransactionDetailPage({ asModal = false }: { asModal?: boolean }) {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const transactionQuery = useTransaction(id);
  const approveMutation = useApproveTransaction(id);
  const rejectMutation = useRejectTransaction(id);
  const { notify } = useToast();
  const [decisionMode, setDecisionMode] = useState<'approve' | 'reject' | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const approveConfirmRef = useRef<HTMLButtonElement>(null);
  const reasonInputRef = useRef<HTMLTextAreaElement>(null);
  const decisionCardRef = useRef<HTMLElement>(null);
  const transaction = transactionQuery.data;
  useDocumentTitle(transaction?.reference);
  const isProcessing = approveMutation.isPending || rejectMutation.isPending;

  useEffect(() => {
    if (decisionMode === null) return;
    decisionCardRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (decisionMode === 'approve') approveConfirmRef.current?.focus();
    if (decisionMode === 'reject') reasonInputRef.current?.focus();
  }, [decisionMode]);

  useEffect(() => {
    if (asModal || decisionMode === null || isProcessing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDecisionMode(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [asModal, decisionMode, isProcessing]);

  function closeModal(): void {
    if (decisionMode !== null) {
      if (!isProcessing) setDecisionMode(null);
      return;
    }
    navigate(-1);
  }

  function present(content: ReactNode, header?: ReactNode, footer?: ReactNode): ReactNode {
    if (!asModal) return content;
    return (
      <DetailModal
        decisionOpen={decisionMode !== null}
        processing={isProcessing}
        onCancelDecision={() => setDecisionMode(null)}
      >
        <div className="detail-modal__header">
          <span className="detail-modal__handle" aria-hidden="true" />
          <div className="detail-modal__header-row">
            <div className="detail-modal__title-slot">{header}</div>
            <button
              className="detail-modal__close"
              type="button"
              disabled={isProcessing}
              onClick={closeModal}
              aria-label={decisionMode !== null ? 'Retour au détail' : 'Fermer le détail'}
            >
              <CloseIcon size={18} />
            </button>
          </div>
        </div>
        <div className="detail-modal__body">{content}</div>
        {footer && <div className="detail-modal__footer">{footer}</div>}
      </DetailModal>
    );
  }

  function openApprove(): void {
    approveMutation.reset();
    setDecisionMode('approve');
  }

  function openReject(): void {
    rejectMutation.reset();
    setReason('');
    setReasonError('');
    setDecisionMode('reject');
  }

  function handleDecisionError(error: unknown): void {
    if (error instanceof ApiError && error.status === 409 && error.code === 'INVALID_STATUS_TRANSITION') {
      setDecisionMode(null);
      notify('Cette transaction a déjà été traitée.', 'error');
    }
  }

  function approve(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isProcessing || transaction?.status !== 'PENDING') return;
    approveMutation.mutate(undefined, {
      onSuccess: () => setDecisionMode(null),
      onError: handleDecisionError,
    });
  }

  function reject(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isProcessing || transaction?.status !== 'PENDING') return;
    const result = rejectionReasonSchema.safeParse(reason);
    if (!result.success) {
      setReasonError(result.error.issues[0]?.message ?? 'Saisissez un motif valide.');
      reasonInputRef.current?.focus();
      return;
    }
    setReasonError('');
    rejectMutation.mutate(result.data, {
      onSuccess: () => setDecisionMode(null),
      onError: handleDecisionError,
    });
  }

  if (transactionQuery.isPending) {
    return present(
      <div className="page-stack">
        <div className="skeleton skeleton--title" />
        <div className="panel detail-skeleton">
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line" />
        </div>
      </div>,
      <div className="detail-modal__heading-copy">
        <div className="eyebrow">DÉTAIL DE L’OPÉRATION</div>
        <h1 id="detail-title">Chargement…</h1>
      </div>,
    );
  }

  if (transactionQuery.isError && transactionQuery.error instanceof ApiError && transactionQuery.error.status === 404) {
    return present(
      <div className="page-stack">
        <section className="empty-state panel">
          <span className="empty-state__icon" aria-hidden="true"><EmptyBoxIcon size={24} /></span>
          <h1 id={asModal ? undefined : 'detail-title'}>Transaction introuvable</h1>
          <p>Cette transaction n’existe pas ou n’est plus disponible.</p>
          <Link className="button button--primary" to="/transactions">Retour aux transactions</Link>
        </section>
      </div>,
      <div className="detail-modal__heading-copy">
        <div className="eyebrow">DÉTAIL DE L’OPÉRATION</div>
        <h1 id="detail-title">Transaction introuvable</h1>
      </div>,
    );
  }

  if (transactionQuery.isError || !transaction) {
    return present(
      <div className="page-stack">
        {!asModal && (
          <Link className="back-link" to="/transactions">
            <ArrowLeftIcon size={15} /> Retour aux transactions
          </Link>
        )}
        <ErrorPanel message={errorMessage(transactionQuery.error)} onRetry={() => void transactionQuery.refetch()} />
      </div>,
      <div className="detail-modal__heading-copy">
        <div className="eyebrow">DÉTAIL DE L’OPÉRATION</div>
        <h1 id="detail-title">Erreur de chargement</h1>
      </div>,
    );
  }

  const canDecide = transaction.status === 'PENDING';
  const rejectError = rejectMutation.error instanceof ApiError
    ? rejectMutation.error.message
    : rejectMutation.error instanceof Error
      ? rejectMutation.error.message
      : '';
  const approveError = approveMutation.error instanceof ApiError
    ? approveMutation.error.message
    : approveMutation.error instanceof Error
      ? approveMutation.error.message
      : '';

  const headerContent = (
    <div className="detail-heading">
      <div>
        <div className="eyebrow">DÉTAIL DE L’OPÉRATION</div>
        <h1 id="detail-title">{transaction.reference}</h1>
        <p>Créée le {formatDate(transaction.createdAt)}</p>
      </div>
      <div className="detail-heading__status">
        <TransactionStatusBadge status={transaction.status} />
        <span className="type-chip">{typeLabels[transaction.type]}</span>
      </div>
    </div>
  );

  const decisionSection = (
    <section className={asModal ? 'decision-panel decision-panel--modal' : 'panel decision-panel'} ref={decisionCardRef} aria-labelledby="decision-heading">
      <div className="decision-area">
        {decisionMode === null ? (
          <>
            <div>
              <h2 id="decision-heading">Décision</h2>
              <p>{canDecide ? 'Cette transaction attend votre validation.' : 'Cette transaction a été traitée.'}</p>
            </div>
            {canDecide ? (
              <div className="decision-actions">
                <button className="button button--secondary button--danger" type="button" disabled={isProcessing} onClick={openReject}>
                  Rejeter
                </button>
                <button className="button button--primary" type="button" disabled={isProcessing} onClick={openApprove}>
                  Approuver
                </button>
              </div>
            ) : (
              <span className="terminal-note">Aucune autre décision n’est possible.</span>
            )}
          </>
        ) : (
          <form className="decision-confirmation" aria-labelledby="decision-confirmation-title" onSubmit={decisionMode === 'approve' ? approve : reject} noValidate>
            <div className="decision-confirmation__heading">
              <span
                className={`decision-confirmation__icon${decisionMode === 'approve' ? ' decision-confirmation__icon--approve' : ' decision-confirmation__icon--reject'}`}
                aria-hidden="true"
              >
                {decisionMode === 'approve' ? <CheckIcon size={17} /> : <AlertIcon size={17} />}
              </span>
              <div>
                <h2 id="decision-confirmation-title">
                  {decisionMode === 'approve' ? 'Confirmer l’approbation' : 'Confirmer le rejet'}
                </h2>
                <p>{decisionMode === 'approve' ? 'Cette décision ne pourra pas être annulée.' : 'Le motif sera conservé dans l’historique.'}</p>
              </div>
              <button
                className="decision-confirmation__close"
                type="button"
                disabled={isProcessing}
                onClick={() => setDecisionMode(null)}
                aria-label="Retour au détail"
              >
                <CloseIcon size={15} />
              </button>
            </div>

            {decisionMode === 'approve' ? (
              <div className="approval-summary">
                <span>{transaction.reference}</span>
                <strong>{formatAmount(transaction.amount, transaction.currency)}</strong>
                <small>{transaction.counterparty}</small>
              </div>
            ) : (
              <div className="field">
                <label htmlFor="reject-reason">Motif <span aria-hidden="true">*</span></label>
                <textarea
                  id="reject-reason"
                  ref={reasonInputRef}
                  rows={3}
                  maxLength={255}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setReasonError('');
                  }}
                  aria-invalid={Boolean(reasonError)}
                  aria-describedby={reasonError ? 'reason-error' : 'reason-help'}
                  placeholder="Indiquez la raison du rejet…"
                />
                {reasonError ? (
                  <span className="field-error" id="reason-error">{reasonError}</span>
                ) : (
                  <span className="field-hint" id="reason-help">{reason.trim().length}/255 caractères (minimum 3).</span>
                )}
              </div>
            )}

            {decisionMode === 'approve' && approveError && <p className="form-alert" role="alert">{approveError}</p>}
            {decisionMode === 'reject' && rejectError && <p className="form-alert" role="alert">{rejectError}</p>}

            <div className="decision-confirmation__actions">
              <button className="button button--secondary" type="button" disabled={isProcessing} onClick={() => setDecisionMode(null)}>
                Annuler
              </button>
              <button
                className={`button ${decisionMode === 'approve' ? 'button--primary' : 'button--danger-solid'}`}
                type="submit"
                ref={decisionMode === 'approve' ? approveConfirmRef : undefined}
                disabled={isProcessing || !canDecide}
              >
                {isProcessing ? 'Traitement…' : decisionMode === 'approve' ? 'Confirmer l’approbation' : 'Confirmer le rejet'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );

  return present(
    <div className="page-stack detail-stack">
      {!asModal && (
        <>
          <Link className="back-link" to="/transactions">
            <ArrowLeftIcon size={15} /> Retour aux transactions
          </Link>
          <header>{headerContent}</header>
        </>
      )}

      <div className="detail-layout">
        <section className="panel detail-main" aria-labelledby="overview-heading">
          <div className="panel__heading">
            <div>
              <h2 id="overview-heading">Vue d’ensemble</h2>
              <p>Informations enregistrées pour cette opération.</p>
            </div>
          </div>
          <div className="amount-hero">
            <span>Montant de la transaction</span>
            <strong>{formatAmount(transaction.amount, transaction.currency)}</strong>
            <small>{transaction.currency}</small>
          </div>
          <dl className="detail-grid">
            <div><dt>Contrepartie</dt><dd>{transaction.counterparty}</dd></div>
            <div><dt>Type d’opération</dt><dd>{typeLabels[transaction.type]}</dd></div>
            {transaction.beneficiary && (
              <div className="detail-grid__wide">
                <dt>Bénéficiaire enregistré</dt>
                <dd>
                  {channelLabels[transaction.beneficiary.channel]} · {transaction.beneficiary.accountNumber}
                  {transaction.beneficiary.provider ? ` · ${transaction.beneficiary.provider}` : ''}
                </dd>
              </div>
            )}
            <div><dt>Statut</dt><dd>{statusLabels[transaction.status]}</dd></div>
            <div><dt>Date de création</dt><dd>{formatDate(transaction.createdAt)}</dd></div>
            <div><dt>Dernière mise à jour</dt><dd>{formatDate(transaction.updatedAt)}</dd></div>
            <div><dt>Décidée le</dt><dd>{transaction.decidedAt ? formatDate(transaction.decidedAt) : '—'}</dd></div>
            <div className="detail-grid__wide"><dt>Description</dt><dd>{transaction.description || 'Aucune description'}</dd></div>
            {transaction.rejectionReason && (
              <div className="detail-grid__wide"><dt>Motif du rejet</dt><dd>{transaction.rejectionReason}</dd></div>
            )}
          </dl>
        </section>

        <section className="panel history-panel" aria-labelledby="history-heading">
          <div className="panel__heading">
            <div>
              <h2 id="history-heading">Historique</h2>
              <p>Suivi des changements de statut.</p>
            </div>
          </div>
          {transaction.history && transaction.history.length > 0 ? (
            <ol className="timeline">
              {transaction.history.map((item, index) => (
                <li className="timeline__item" key={item.id}>
                  <span className={`timeline__marker timeline__marker--${item.toStatus.toLowerCase()}`} aria-hidden="true">
                    {item.toStatus === 'APPROVED'
                      ? <CheckIcon size={11} strokeWidth={2.4} />
                      : item.toStatus === 'REJECTED'
                        ? <CloseIcon size={11} strokeWidth={2.4} />
                        : <span className="timeline__dot" />}
                  </span>
                  <div className="timeline__content">
                    <strong>{item.fromStatus ? statusLabels[item.fromStatus] : 'Créée'} → {statusLabels[item.toStatus]}</strong>
                    <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                    {item.reason && <p>Motif : {item.reason}</p>}
                  </div>
                  {index === 0 && <span className="timeline__origin">ORIGINE</span>}
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted-copy">Aucun événement dans l’historique.</p>
          )}
        </section>
      </div>

      {!asModal && decisionSection}
    </div>,
    headerContent,
    decisionSection,
  );
}
