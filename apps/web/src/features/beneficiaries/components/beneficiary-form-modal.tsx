import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';
import { ApiError } from '../../../shared/http/api-error';
import { CloseIcon } from '../../../shared/ui/icons';
import { SelectField } from '../../../shared/ui/select-field';
import { useCreateBeneficiary, useUpdateBeneficiary } from '../hooks/beneficiaries.hooks';
import { channelAccountMeta, channelOptions, countryOptions } from '../model/beneficiary.labels';
import {
  createBeneficiarySchema,
  type Beneficiary,
  type CreateBeneficiaryInput,
} from '../schemas/beneficiary.schemas';

type BeneficiaryFormField = keyof CreateBeneficiaryInput;
const beneficiaryFields = new Set<BeneficiaryFormField>([
  'name',
  'channel',
  'accountNumber',
  'provider',
  'country',
  'email',
  'notes',
]);

type BeneficiaryFormModalProps = {
  open: boolean;
  editing: Beneficiary | null;
  onClose: () => void;
  onSaved?: (beneficiary: Beneficiary) => void;
};

export function BeneficiaryFormModal({ open, editing, onClose, onSaved }: BeneficiaryFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const createMutation = useCreateBeneficiary();
  const updateMutation = useUpdateBeneficiary();
  const [globalError, setGlobalError] = useState('');
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const form = useForm<CreateBeneficiaryInput>({
    resolver: zodResolver(createBeneficiarySchema),
    defaultValues: {
      name: '',
      channel: 'MOBILE_MONEY',
      accountNumber: '',
      provider: '',
      country: 'CM',
      email: '',
      notes: '',
    },
    mode: 'onBlur',
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setGlobalError('');
    form.reset({
      name: editing?.name ?? '',
      channel: editing?.channel ?? 'MOBILE_MONEY',
      accountNumber: editing?.accountNumber ?? '',
      provider: editing?.provider ?? '',
      country: editing?.country ?? '',
      email: editing?.email ?? '',
      notes: editing?.notes ?? '',
    });
  }, [editing, form, open]);

  if (!open) return null;

  const selectedChannel = form.watch('channel');
  const accountMeta = channelAccountMeta[selectedChannel];
  const { errors } = form.formState;

  const submit: SubmitHandler<CreateBeneficiaryInput> = (values) => {
    setGlobalError('');
    const handleSuccess = (beneficiary: Beneficiary) => {
      onSaved?.(beneficiary);
      onClose();
    };
    const handleError = (error: unknown) => {
      if (error instanceof ApiError && error.status === 400 && error.code === 'VALIDATION_ERROR') {
        let mapped = 0;
        for (const detail of error.validationDetails()) {
          if (beneficiaryFields.has(detail.field as BeneficiaryFormField)) {
            form.setError(detail.field as BeneficiaryFormField, { type: 'server', message: detail.message });
            mapped += 1;
          }
        }
        if (mapped > 0) return;
      }
      setGlobalError(error instanceof Error ? error.message : 'L’enregistrement a échoué.');
    };

    if (editing) {
      updateMutation.mutate({ id: editing.id, input: values }, { onSuccess: handleSuccess, onError: handleError });
    } else {
      createMutation.mutate(values, { onSuccess: handleSuccess, onError: handleError });
    }
  };

  return (
    <dialog
      className="detail-modal detail-modal--form"
      ref={dialogRef}
      aria-labelledby="beneficiary-modal-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!isSaving) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose();
      }}
    >
      <div className="detail-modal__header">
        <span className="detail-modal__handle" aria-hidden="true" />
        <div className="detail-modal__header-row">
          <div className="detail-modal__title-slot">
            <div className="eyebrow">{editing ? 'MODIFICATION' : 'NOUVEAU BÉNÉFICIAIRE'}</div>
            <h1 id="beneficiary-modal-title" className="beneficiary-modal__title">
              {editing ? `Modifier « ${editing.name} »` : 'Créer un bénéficiaire'}
            </h1>
          </div>
          <button
            className="detail-modal__close"
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Fermer le formulaire"
          >
            <CloseIcon size={18} />
          </button>
        </div>
      </div>

      <form className="detail-modal__body beneficiary-modal__form" onSubmit={form.handleSubmit(submit)} noValidate>
        <div className="form-grid">
          <div className="field form-grid__wide">
            <label htmlFor="beneficiary-name">Nom complet ou raison sociale <span aria-hidden="true">*</span></label>
            <input
              id="beneficiary-name"
              type="text"
              maxLength={100}
              placeholder="Ex. Awa Ndiaye ou Société Étoile"
              {...form.register('name')}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'beneficiary-name-error' : undefined}
            />
            {errors.name && <span className="field-error" id="beneficiary-name-error">{errors.name.message}</span>}
          </div>

          <div className="field">
            <Controller
              control={form.control}
              name="channel"
              render={({ field }) => (
                <SelectField
                  id="beneficiary-channel"
                  label="Canal de paiement"
                  required
                  value={field.value}
                  options={channelOptions}
                  onChange={field.onChange}
                  invalid={Boolean(errors.channel)}
                  describedBy={errors.channel ? 'beneficiary-channel-error' : undefined}
                />
              )}
            />
            {errors.channel && <span className="field-error" id="beneficiary-channel-error">{errors.channel.message}</span>}
          </div>

          <div className="field">
            <label htmlFor="beneficiary-account">{accountMeta.label} <span aria-hidden="true">*</span></label>
            <input
              id="beneficiary-account"
              type="text"
              maxLength={64}
              placeholder={accountMeta.placeholder}
              {...form.register('accountNumber')}
              aria-invalid={Boolean(errors.accountNumber)}
              aria-describedby={errors.accountNumber ? 'beneficiary-account-error' : undefined}
            />
            {errors.accountNumber && (
              <span className="field-error" id="beneficiary-account-error">{errors.accountNumber.message}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="beneficiary-provider">
              Opérateur / Établissement <span className="optional-label">Optionnel</span>
            </label>
            <input
              id="beneficiary-provider"
              type="text"
              maxLength={80}
              placeholder={accountMeta.providerPlaceholder}
              {...form.register('provider')}
              aria-invalid={Boolean(errors.provider)}
              aria-describedby={errors.provider ? 'beneficiary-provider-error' : undefined}
            />
            {errors.provider && <span className="field-error" id="beneficiary-provider-error">{errors.provider.message}</span>}
          </div>

          <div className="field">
            <Controller
              control={form.control}
              name="country"
              render={({ field }) => (
                <SelectField
                  id="beneficiary-country"
                  label="Pays"
                  value={field.value ?? ''}
                  options={countryOptions}
                  onChange={field.onChange}
                  invalid={Boolean(errors.country)}
                  describedBy={errors.country ? 'beneficiary-country-error' : undefined}
                />
              )}
            />
            {errors.country && <span className="field-error" id="beneficiary-country-error">{errors.country.message}</span>}
          </div>

          <div className="field form-grid__wide">
            <label htmlFor="beneficiary-email">
              E-mail <span className="optional-label">Optionnel</span>
            </label>
            <input
              id="beneficiary-email"
              type="email"
              maxLength={120}
              placeholder="contact@beneficiaire.cm"
              {...form.register('email')}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'beneficiary-email-error' : undefined}
            />
            {errors.email && <span className="field-error" id="beneficiary-email-error">{errors.email.message}</span>}
          </div>

          <div className="field form-grid__wide">
            <label htmlFor="beneficiary-notes">
              Notes <span className="optional-label">Optionnel</span>
            </label>
            <textarea
              id="beneficiary-notes"
              rows={2}
              maxLength={255}
              placeholder="Informations utiles pour l’équipe opérations…"
              {...form.register('notes')}
              aria-invalid={Boolean(errors.notes)}
              aria-describedby="beneficiary-notes-help"
            />
            <div className="field-footnote">
              <span className={errors.notes ? 'field-error' : 'field-hint'} id="beneficiary-notes-help">
                {errors.notes?.message ?? '255 caractères maximum.'}
              </span>
              <span className="field-hint">{form.watch('notes')?.length ?? 0}/255</span>
            </div>
          </div>
        </div>

        {globalError && <p className="form-alert" role="alert">{globalError}</p>}

        <div className="form-actions">
          <button className="button button--secondary" type="button" disabled={isSaving} onClick={onClose}>
            Annuler
          </button>
          <button className="button button--primary" type="submit" disabled={isSaving}>
            {isSaving ? <><span className="spinner" aria-hidden="true" /> Enregistrement…</> : editing ? 'Enregistrer' : 'Créer le bénéficiaire'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
