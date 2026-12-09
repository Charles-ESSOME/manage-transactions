import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { SubmitHandler } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../../shared/http/api-error';
import {
  createTransactionSchema,
  currencies,
  transactionTypes,
  type CreateTransactionInput,
} from '../schemas/transaction.schemas';
import { useCreateTransaction } from '../hooks/transactions.hooks';
import { typeLabels } from '../model/transaction.labels';
import { useDocumentTitle } from '../../../shared/hooks/use-document-title';
import { ArrowLeftIcon, InfoIcon } from '../../../shared/ui/icons';
import { SelectField } from '../../../shared/ui/select-field';
import { BeneficiaryCombobox } from '../../beneficiaries/components/beneficiary-combobox';
import { useBeneficiary } from '../../beneficiaries/hooks/beneficiaries.hooks';
import type { Beneficiary } from '../../beneficiaries/schemas/beneficiary.schemas';

type TransactionField = keyof CreateTransactionInput;
const transactionFields = new Set<TransactionField>(['type', 'amount', 'currency', 'beneficiaryId', 'counterparty', 'description']);
const typeOptions = transactionTypes.map((type) => ({ value: type, label: typeLabels[type] }));
const currencyOptions = currencies.map((currency) => ({ value: currency, label: currency }));

export function CreateTransactionPage() {
  useDocumentTitle('Nouvelle transaction');
  const [searchParams] = useSearchParams();
  const preselectedBeneficiaryId = searchParams.get('beneficiaryId') ?? '';
  const preselectedQuery = useBeneficiary(preselectedBeneficiaryId);
  const mutation = useCreateTransaction();
  const navigate = useNavigate();
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [globalError, setGlobalError] = useState('');
  const [selectedBeneficiary, setSelectedBeneficiary] = useState<Beneficiary | null>(null);
  const form = useForm<CreateTransactionInput>({
    resolver: zodResolver(createTransactionSchema),
    defaultValues: { type: 'DEPOSIT', amount: '', currency: 'XAF', beneficiaryId: undefined, counterparty: '', description: '' },
    mode: 'onBlur',
  });

  useEffect(() => {
    const loaded = preselectedQuery.data;
    if (!loaded || selectedBeneficiary?.id === loaded.id) return;
    setSelectedBeneficiary(loaded);
    form.setValue('beneficiaryId', loaded.id, { shouldValidate: true });
    form.setValue('counterparty', loaded.name, { shouldValidate: true });
  }, [form, preselectedQuery.data, selectedBeneficiary?.id]);

  const submit: SubmitHandler<CreateTransactionInput> = (values) => {
    setGlobalError('');
    mutation.mutate({ input: values, idempotencyKey }, {
      onSuccess: (transaction) => {
        setIdempotencyKey(crypto.randomUUID());
        void navigate(`/transactions/success/${transaction.id}`, {
          state: { draft: { amount: values.amount, currency: values.currency, type: values.type, counterparty: values.counterparty } },
        });
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError && error.status === 400 && error.code === 'VALIDATION_ERROR') {
          const details = error.validationDetails();
          let mappedCount = 0;
          for (const detail of details) {
            if (transactionFields.has(detail.field as TransactionField)) {
              form.setError(detail.field as TransactionField, { type: 'server', message: detail.message });
              mappedCount += 1;
            }
          }
          if (mappedCount > 0) return;
        }
        setGlobalError(error instanceof Error ? error.message : 'La création a échoué. Réessayez.');
      },
    });
  };

  const { errors } = form.formState;

  return (
    <div className="page-stack page-stack--narrow page-stack--form">
      <div className="form-page-header">
        <Link className="back-link" to="/transactions">
          <ArrowLeftIcon size={15} /> Retour aux transactions
        </Link>
        <header className="page-heading page-heading--compact">
          <div>
            <div className="eyebrow">NOUVELLE OPÉRATION</div>
            <h1>Créer une transaction</h1>
            <p>Enregistrez une opération. Elle entrera en attente de validation.</p>
          </div>
        </header>
      </div>

      <form className="panel form-panel" onSubmit={form.handleSubmit(submit)} noValidate>
        <div className="form-section-heading">
          <span className="step-number">01</span>
          <div><h2>Détails de la transaction</h2><p>Complétez les informations de l’opération.</p></div>
        </div>

        <div className="form-grid form-grid--transaction">
          <div className="field">
            <Controller
              control={form.control}
              name="type"
              render={({ field }) => <SelectField id="type" label="Type d’opération" required value={field.value} options={typeOptions} onChange={field.onChange} invalid={Boolean(errors.type)} describedBy={errors.type ? 'type-error' : undefined} />}
            />
            {errors.type && <span className="field-error" id="type-error">{errors.type.message}</span>}
          </div>

          <div className="field">
            <Controller
              control={form.control}
              name="currency"
              render={({ field }) => <SelectField id="currency" label="Devise" required value={field.value} options={currencyOptions} onChange={field.onChange} invalid={Boolean(errors.currency)} describedBy={errors.currency ? 'currency-error' : undefined} />}
            />
            {errors.currency && <span className="field-error" id="currency-error">{errors.currency.message}</span>}
          </div>

          <div className="field">
            <label htmlFor="amount">Montant <span aria-hidden="true">*</span></label>
            <div className="input-with-suffix">
              <input
                id="amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                maxLength={15}
                {...form.register('amount', { setValueAs: (value: unknown) => typeof value === 'string' ? value.trim().replace(',', '.') : value })}
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'amount-error' : 'amount-help'}
              />
              <span>{form.watch('currency')}</span>
            </div>
            <span className={errors.amount ? 'field-error' : 'field-hint'} id={errors.amount ? 'amount-error' : 'amount-help'}>
              {errors.amount?.message ?? 'Jusqu’à 12 chiffres et 2 décimales.'}
            </span>
          </div>

          <div className="field form-grid__wide">
            <label htmlFor="counterparty">Bénéficiaire / Contrepartie <span aria-hidden="true">*</span></label>
            <Controller
              control={form.control}
              name="counterparty"
              render={({ field }) => (
                <BeneficiaryCombobox
                  id="counterparty"
                  value={field.value}
                  selectedBeneficiary={selectedBeneficiary}
                  invalid={Boolean(errors.counterparty)}
                  describedBy={errors.counterparty ? 'counterparty-error' : 'counterparty-help'}
                  onChangeText={(text) => {
                    field.onChange(text);
                    form.clearErrors('counterparty');
                  }}
                  onSelectBeneficiary={(beneficiary) => {
                    setSelectedBeneficiary(beneficiary);
                    form.setValue('beneficiaryId', beneficiary?.id, { shouldValidate: true });
                    if (beneficiary) {
                      form.setValue('counterparty', beneficiary.name, { shouldValidate: true });
                      form.clearErrors('counterparty');
                    }
                  }}
                />
              )}
            />
            <span className={errors.counterparty ? 'field-error' : 'field-hint'} id={errors.counterparty ? 'counterparty-error' : 'counterparty-help'}>
              {errors.counterparty?.message ?? 'Sélectionnez ou créez un bénéficiaire directement dans le champ.'}
            </span>
          </div>

          <div className="field form-grid__wide">
            <label htmlFor="description">Description <span className="optional-label">Optionnel</span></label>
            <textarea id="description" rows={2} maxLength={255} placeholder="Ajoutez une note pour faciliter le suivi…" {...form.register('description')} aria-invalid={Boolean(errors.description)} aria-describedby="description-help" />
            <div className="field-footnote">
              <span className={errors.description ? 'field-error' : 'field-hint'} id="description-help">{errors.description?.message ?? '255 caractères maximum.'}</span>
              <span className="field-hint">{form.watch('description')?.length ?? 0}/255</span>
            </div>
          </div>
        </div>

        <div className="form-notice">
          <span aria-hidden="true"><InfoIcon size={16} /></span>
          <p>La transaction sera ajoutée <strong>en attente</strong> et pourra être approuvée ou rejetée ensuite.</p>
        </div>
        <div className="form-global-message" role="status" aria-live="polite">{globalError}</div>
        <div className="form-actions">
          <Link className="button button--secondary" to="/transactions">Annuler</Link>
          <button className="button button--primary" type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <><span className="spinner" aria-hidden="true" /> Création…</> : 'Créer'}
          </button>
        </div>
      </form>
    </div>
  );
}
