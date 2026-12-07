import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { ApiError } from '../../../shared/http/api-error';
import {
  createTransactionSchema, currencies, transactionTypes,
  type CreateTransactionInput,
} from '../api/transactions.api';
import { useCreateTransaction } from '../hooks/transactions.hooks';

export function CreateTransactionPage() {
  const mutation = useCreateTransaction();
  const form = useForm<CreateTransactionInput>({
    resolver: zodResolver(createTransactionSchema),
    defaultValues: { type: 'DEPOSIT', amount: '', currency: 'XAF', counterparty: '', description: '' },
    mode: 'onBlur',
  });

  function submit(values: CreateTransactionInput): void {
    mutation.mutate(values, {
      onError: (error: unknown) => {
        if (error instanceof ApiError && error.status === 400) {
          for (const detail of error.validationDetails()) {
            if (detail.field === 'type' || detail.field === 'amount' || detail.field === 'currency' || detail.field === 'counterparty' || detail.field === 'description') {
              form.setError(detail.field, { type: 'server', message: detail.message });
            }
          }
        }
      },
    });
  }

  return (
    <div className="page-stack page-stack--narrow">
      <Link className="back-link" to="/transactions"><span aria-hidden="true">←</span> Retour au registre</Link>
      <div className="page-heading page-heading--compact">
        <div><div className="eyebrow">NOUVELLE OPÉRATION</div><h1>Créer une transaction</h1><p>Renseignez les informations de l’opération à enregistrer.</p></div>
      </div>

      <form className="panel form-panel" onSubmit={form.handleSubmit(submit)} noValidate>
        <div className="form-section-heading"><span className="step-number">01</span><div><h2>Détails de la transaction</h2><p>Les champs marqués d’un astérisque sont obligatoires.</p></div></div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="type">Type d’opération <span aria-hidden="true">*</span></label>
            <select id="type" {...form.register('type')} aria-invalid={Boolean(form.formState.errors.type)} aria-describedby={form.formState.errors.type ? 'type-error' : undefined}>
              {transactionTypes.map((type) => <option key={type} value={type}>{type === 'DEPOSIT' ? 'Dépôt' : type === 'WITHDRAWAL' ? 'Retrait' : 'Transfert'}</option>)}
            </select>
            {form.formState.errors.type && <span className="field-error" id="type-error">{form.formState.errors.type.message}</span>}
          </div>

          <div className="field">
            <label htmlFor="currency">Devise <span aria-hidden="true">*</span></label>
            <select id="currency" {...form.register('currency')} aria-invalid={Boolean(form.formState.errors.currency)} aria-describedby={form.formState.errors.currency ? 'currency-error' : undefined}>
              {currencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
            </select>
            {form.formState.errors.currency && <span className="field-error" id="currency-error">{form.formState.errors.currency.message}</span>}
          </div>

          <div className="field form-grid__wide">
            <label htmlFor="amount">Montant <span aria-hidden="true">*</span></label>
            <div className="input-with-suffix">
              <input id="amount" type="text" inputMode="decimal" autoComplete="off" placeholder="0,00" maxLength={15} {...form.register('amount')} aria-invalid={Boolean(form.formState.errors.amount)} aria-describedby={form.formState.errors.amount ? 'amount-error' : 'amount-help'} />
              <span>{form.watch('currency')}</span>
            </div>
            <span className={form.formState.errors.amount ? 'field-error' : 'field-hint'} id={form.formState.errors.amount ? 'amount-error' : 'amount-help'}>{form.formState.errors.amount?.message ?? 'Montant positif, jusqu’à 12 chiffres et 2 décimales. La valeur est conservée exactement.'}</span>
          </div>

          <div className="field form-grid__wide">
            <label htmlFor="counterparty">Contrepartie <span aria-hidden="true">*</span></label>
            <input id="counterparty" type="text" autoComplete="off" maxLength={100} placeholder="Nom du bénéficiaire ou de l’émetteur" {...form.register('counterparty')} aria-invalid={Boolean(form.formState.errors.counterparty)} aria-describedby={form.formState.errors.counterparty ? 'counterparty-error' : undefined} />
            {form.formState.errors.counterparty && <span className="field-error" id="counterparty-error">{form.formState.errors.counterparty.message}</span>}
          </div>

          <div className="field form-grid__wide">
            <label htmlFor="description">Description <span className="optional-label">Optionnel</span></label>
            <textarea id="description" rows={3} maxLength={255} placeholder="Ajoutez une note pour faciliter le suivi…" {...form.register('description')} aria-invalid={Boolean(form.formState.errors.description)} aria-describedby="description-help" />
            <div className="field-footnote"><span className={form.formState.errors.description ? 'field-error' : 'field-hint'} id="description-help">{form.formState.errors.description?.message ?? '255 caractères maximum.'}</span><span className="field-hint">{form.watch('description')?.length ?? 0}/255</span></div>
          </div>
        </div>

        <div className="form-notice"><span aria-hidden="true">ⓘ</span><p>La transaction sera créée avec le statut <strong>En attente</strong>. Une approbation est nécessaire pour finaliser son traitement.</p></div>
        {mutation.isError && <div className="form-alert" role="alert">{mutation.error.message}</div>}
        <div className="form-actions"><Link className="button button--secondary" to="/transactions">Annuler</Link><button className="button button--primary" type="submit" disabled={mutation.isPending}>{mutation.isPending ? <><span className="spinner" aria-hidden="true" /> Enregistrement…</> : 'Créer la transaction'}</button></div>
      </form>
    </div>
  );
}
