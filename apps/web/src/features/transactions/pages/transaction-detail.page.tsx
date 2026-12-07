import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, errorMessage } from '../../../shared/http/api-error';
import { ErrorPanel } from '../../../shared/ui/feedback';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { formatDate, formatMoney } from '../../../shared/utils/format';
import { useDecideTransaction, useTransaction } from '../hooks/transactions.hooks';

function DetailModal({ children }: { children: ReactNode }) {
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

  function close(): void {
    navigate(-1);
  }

  return (
    <dialog className="detail-modal" ref={dialogRef} onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <button className="detail-modal__close" type="button" onClick={close} aria-label="Fermer le détail">×</button>
      {children}
    </dialog>
  );
}

export function TransactionDetailPage({ asModal = false }: { asModal?: boolean }) {
  const { id = '' } = useParams();
  const transactionQuery = useTransaction(id);
  const decision = useDecideTransaction(id);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const approveDialogRef = useRef<HTMLDialogElement>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const transaction = transactionQuery.data;

  function present(content: ReactNode): ReactNode {
    return asModal ? <DetailModal>{content}</DetailModal> : content;
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (rejectDialogOpen && !dialog.open) {
      dialog.showModal();
      reasonRef.current?.focus();
    } else if (!rejectDialogOpen && dialog.open) {
      dialog.close();
    }
  }, [rejectDialogOpen]);

  useEffect(() => {
    const dialog = approveDialogRef.current;
    if (!dialog) return;
    if (approveDialogOpen && !dialog.open) dialog.showModal();
    else if (!approveDialogOpen && dialog.open) dialog.close();
  }, [approveDialogOpen]);

  function approve(): void {
    if (transaction) setApproveDialogOpen(true);
  }

  function confirmApprove(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    decision.mutate({ decision: 'approve' }, { onSuccess: () => setApproveDialogOpen(false) });
  }

  function reject(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const cleaned = reason.trim();
    if (cleaned.length < 3 || cleaned.length > 255) {
      setReasonError('Le motif doit contenir entre 3 et 255 caractères.');
      return;
    }
    setReasonError('');
    decision.mutate({ decision: 'reject', reason: cleaned }, {
      onSuccess: () => setRejectDialogOpen(false),
    });
  }

  if (transactionQuery.isPending) {
    return present(<div className="page-stack"><div className="skeleton skeleton--title" /><div className="panel detail-skeleton"><div className="skeleton skeleton--line" /><div className="skeleton skeleton--line" /><div className="skeleton skeleton--line" /></div></div>);
  }

  if (transactionQuery.isError && transactionQuery.error instanceof ApiError && transactionQuery.error.status === 404) {
    return present(<div className="page-stack"><Link className="back-link" to="/transactions">← Retour au registre</Link><section className="empty-state panel"><span className="empty-state__icon" aria-hidden="true">?</span><h1>Transaction introuvable</h1><p>Elle n’existe pas ou n’est plus accessible.</p><Link className="button button--primary" to="/transactions">Retour aux transactions</Link></section></div>);
  }

  if (transactionQuery.isError || !transaction) {
    return present(<div className="page-stack"><Link className="back-link" to="/transactions">← Retour au registre</Link><ErrorPanel message={errorMessage(transactionQuery.error)} onRetry={() => void transactionQuery.refetch()} /></div>);
  }

  const isPending = transaction.status === 'PENDING';
  return present(
    <div className="page-stack">
      <Link className="back-link" to="/transactions"><span aria-hidden="true">←</span> Retour au registre</Link>
      <div className="detail-heading">
        <div><div className="eyebrow">DÉTAIL DE L’OPÉRATION</div><h1>{transaction.reference}</h1><p>Créée le {formatDate(transaction.createdAt)}</p></div>
        <div className="detail-heading__status"><StatusBadge status={transaction.status} /><span className="type-chip">{transaction.type === 'DEPOSIT' ? 'Dépôt' : transaction.type === 'WITHDRAWAL' ? 'Retrait' : 'Transfert'}</span></div>
      </div>

      <div className="detail-layout">
        <section className="panel detail-main" aria-labelledby="overview-heading">
          <div className="panel__heading"><div><h2 id="overview-heading">Vue d’ensemble</h2><p>Informations enregistrées pour cette transaction.</p></div></div>
          <div className="amount-hero"><span>Montant de la transaction</span><strong>{formatMoney(transaction.amount, transaction.currency)}</strong><small>{transaction.currency}</small></div>
          <dl className="detail-grid">
            <div><dt>Contrepartie</dt><dd>{transaction.counterparty}</dd></div>
            <div><dt>Type d’opération</dt><dd>{transaction.type === 'DEPOSIT' ? 'Dépôt' : transaction.type === 'WITHDRAWAL' ? 'Retrait' : 'Transfert'}</dd></div>
            <div><dt>Date de création</dt><dd>{formatDate(transaction.createdAt)}</dd></div>
            <div><dt>Dernière mise à jour</dt><dd>{formatDate(transaction.updatedAt)}</dd></div>
            <div><dt>Décidée le</dt><dd>{transaction.decidedAt ? formatDate(transaction.decidedAt) : '—'}</dd></div>
            <div><dt>Identifiant</dt><dd className="monospace-value">{transaction.id}</dd></div>
            <div className="detail-grid__wide"><dt>Description</dt><dd>{transaction.description || 'Aucune description'}</dd></div>
            {transaction.rejectionReason && <div className="detail-grid__wide"><dt>Motif du rejet</dt><dd>{transaction.rejectionReason}</dd></div>}
          </dl>

          <div className="decision-area">
            <div><h3>Décision</h3><p>{isPending ? 'Cette transaction attend une validation.' : 'Cette transaction a été traitée.'}</p></div>
            {isPending && <div className="decision-actions"><button className="button button--secondary button--danger" type="button" disabled={decision.isPending} onClick={() => { setReason(''); setReasonError(''); setRejectDialogOpen(true); }}>Rejeter</button><button className="button button--primary" type="button" disabled={decision.isPending} onClick={approve}>{decision.isPending ? <><span className="spinner" aria-hidden="true" /> Traitement…</> : 'Approuver'}</button></div>}
            {!isPending && <span className="terminal-note">Aucune action supplémentaire n’est possible.</span>}
          </div>
        </section>

        <section className="panel history-panel" aria-labelledby="history-heading">
          <div className="panel__heading"><div><h2 id="history-heading">Historique</h2><p>Événements de statut de l’opération.</p></div></div>
          {transaction.history && transaction.history.length > 0 ? (
            <ol className="timeline">
              {transaction.history.map((item, index) => (
                <li className="timeline__item" key={item.id}>
                  <span className={`timeline__marker timeline__marker--${item.toStatus.toLowerCase()}`} aria-hidden="true">{item.toStatus === 'APPROVED' ? '✓' : item.toStatus === 'REJECTED' ? '×' : '·'}</span>
                  <div className="timeline__content"><strong>{item.toStatus === 'PENDING' ? 'Transaction créée' : item.toStatus === 'APPROVED' ? 'Transaction approuvée' : 'Transaction rejetée'}</strong><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>{item.reason && <p>Motif : {item.reason}</p>}</div>
                  {index === 0 && <span className="timeline__origin">ORIGINE</span>}
                </li>
              ))}
            </ol>
          ) : <p className="muted-copy">Aucun événement dans l’historique.</p>}
        </section>
      </div>

      <dialog className="dialog" ref={dialogRef} onClose={() => setRejectDialogOpen(false)} aria-labelledby="reject-dialog-title">
        <form onSubmit={reject} noValidate>
          <div className="dialog__header"><span className="dialog__icon" aria-hidden="true">!</span><button type="button" className="dialog__close" aria-label="Fermer" onClick={() => setRejectDialogOpen(false)}>×</button><div><h2 id="reject-dialog-title">Rejeter cette transaction ?</h2><p>Indiquez le motif qui sera conservé dans l’historique.</p></div></div>
          <div className="field"><label htmlFor="reject-reason">Motif du rejet <span aria-hidden="true">*</span></label><textarea ref={reasonRef} id="reject-reason" rows={4} maxLength={255} value={reason} onChange={(event) => { setReason(event.target.value); setReasonError(''); }} aria-invalid={Boolean(reasonError)} aria-describedby={reasonError ? 'reason-error' : 'reason-help'} placeholder="Décrivez la raison du rejet…" />{reasonError ? <span className="field-error" id="reason-error">{reasonError}</span> : <span className="field-hint" id="reason-help">{reason.trim().length}/255 caractères (minimum 3).</span>}</div>
          {decision.isError && <p role="alert" className="form-alert">{decision.error instanceof Error ? decision.error.message : 'Le rejet a échoué. Réessayez.'}</p>}
          <div className="form-actions"><button className="button button--secondary" type="button" onClick={() => setRejectDialogOpen(false)}>Annuler</button><button className="button button--danger-solid" type="submit" disabled={decision.isPending}>{decision.isPending ? <><span className="spinner" aria-hidden="true" /> Rejet…</> : 'Confirmer le rejet'}</button></div>
        </form>
      </dialog>

      <dialog className="dialog" ref={approveDialogRef} onClose={() => setApproveDialogOpen(false)} aria-labelledby="approve-dialog-title">
        <form onSubmit={confirmApprove}>
          <div className="dialog__header"><span className="dialog__icon dialog__icon--approve" aria-hidden="true">✓</span><button type="button" className="dialog__close" aria-label="Fermer" onClick={() => setApproveDialogOpen(false)}>×</button><div><h2 id="approve-dialog-title">Confirmer l’approbation</h2><p>Vous allez approuver cette transaction. Cette décision ne pourra pas être annulée.</p></div></div>
          <div className="approval-summary"><span>{transaction.reference}</span><strong>{formatMoney(transaction.amount, transaction.currency)}</strong><small>{transaction.counterparty}</small></div>
          {decision.isError && <p role="alert" className="form-alert">{decision.error instanceof Error ? decision.error.message : 'L’approbation a échoué. Réessayez.'}</p>}
          <div className="form-actions"><button className="button button--secondary" type="button" onClick={() => setApproveDialogOpen(false)}>Annuler</button><button className="button button--primary" type="submit" disabled={decision.isPending}>{decision.isPending ? <><span className="spinner" aria-hidden="true" /> Approbation…</> : 'Confirmer l’approbation'}</button></div>
        </form>
      </dialog>
    </div>
  );
}
