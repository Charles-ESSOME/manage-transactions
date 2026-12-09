import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ApiError } from '../../../shared/http/api-error';
import { CheckIcon, CloseIcon, PlusCircleIcon, UsersIcon } from '../../../shared/ui/icons';
import { SelectField } from '../../../shared/ui/select-field';
import { useBeneficiaries, useCreateBeneficiary } from '../hooks/beneficiaries.hooks';
import { channelAccountMeta, channelLabels, channelOptions, countryOptions } from '../model/beneficiary.labels';
import {
  createBeneficiarySchema,
  type Beneficiary,
  type BeneficiaryChannel,
} from '../schemas/beneficiary.schemas';

type BeneficiaryComboboxProps = {
  id: string;
  value: string;
  selectedBeneficiary: Beneficiary | null;
  invalid?: boolean;
  describedBy?: string;
  onChangeText: (value: string) => void;
  onSelectBeneficiary: (beneficiary: Beneficiary | null) => void;
};

export function BeneficiaryCombobox({
  id,
  value,
  selectedBeneficiary,
  invalid = false,
  describedBy,
  onChangeText,
  onSelectBeneficiary,
}: BeneficiaryComboboxProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState(value.trim());
  const [inlineOpen, setInlineOpen] = useState(false);
  const [inlineName, setInlineName] = useState('');
  const [inlineChannel, setInlineChannel] = useState<BeneficiaryChannel>('MOBILE_MONEY');
  const [inlineAccount, setInlineAccount] = useState('');
  const [inlineProvider, setInlineProvider] = useState('');
  const [inlineCountry, setInlineCountry] = useState('CM');
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [inlineServerError, setInlineServerError] = useState('');

  const createMutation = useCreateBeneficiary();
  const beneficiariesQuery = useBeneficiaries({
    page: 1,
    limit: 15,
    q: debouncedQuery,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(value.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const trimmed = value.trim();
  const items = beneficiariesQuery.data?.data ?? [];
  const exactMatch = items.some((item) => item.name.toLowerCase() === trimmed.toLowerCase());
  const accountMeta = channelAccountMeta[inlineChannel];

  function openInlineCreator(): void {
    setInlineName(trimmed);
    setInlineChannel('MOBILE_MONEY');
    setInlineAccount('');
    setInlineProvider('');
    setInlineCountry('CM');
    setInlineErrors({});
    setInlineServerError('');
    setInlineOpen(true);
    setOpen(false);
  }

  function handleSelect(beneficiary: Beneficiary): void {
    onSelectBeneficiary(beneficiary);
    onChangeText(beneficiary.name);
    setOpen(false);
    setInlineOpen(false);
  }

  function handleClearSelection(): void {
    onSelectBeneficiary(null);
    onChangeText('');
    setOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (event.key === 'ArrowDown') {
      setOpen(true);
    }
  }

  function submitInlineBeneficiary(): void {
    setInlineServerError('');
    const parsed = createBeneficiarySchema.safeParse({
      name: inlineName,
      channel: inlineChannel,
      accountNumber: inlineAccount,
      provider: inlineProvider,
      country: inlineCountry,
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setInlineErrors(nextErrors);
      return;
    }
    setInlineErrors({});
    createMutation.mutate(parsed.data, {
      onSuccess: (created) => {
        handleSelect(created);
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError && error.status === 400 && error.code === 'VALIDATION_ERROR') {
          const nextErrors: Record<string, string> = {};
          for (const detail of error.validationDetails()) {
            nextErrors[detail.field] = detail.message;
          }
          if (Object.keys(nextErrors).length > 0) {
            setInlineErrors(nextErrors);
            return;
          }
        }
        setInlineServerError(error instanceof Error ? error.message : 'Impossible de créer le bénéficiaire.');
      },
    });
  }

  if (selectedBeneficiary) {
    return (
      <div className="beneficiary-selected-card" role="group" aria-label="Bénéficiaire sélectionné">
        <div className="beneficiary-selected-card__icon" aria-hidden="true">
          <UsersIcon size={17} />
        </div>
        <div className="beneficiary-selected-card__info">
          <div className="beneficiary-selected-card__title">
            <strong>{selectedBeneficiary.name}</strong>
            <span className="type-chip">{channelLabels[selectedBeneficiary.channel]}</span>
          </div>
          <small>
            {[selectedBeneficiary.accountNumber, selectedBeneficiary.provider, selectedBeneficiary.country]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </div>
        <button className="button button--secondary beneficiary-selected-card__change" type="button" onClick={handleClearSelection}>
          Changer
        </button>
      </div>
    );
  }

  return (
    <div className="beneficiary-combobox" ref={rootRef}>
      <div className="beneficiary-combobox__input-wrap">
        <input
          id={id}
          ref={inputRef}
          type="text"
          autoComplete="off"
          maxLength={100}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          placeholder="Rechercher un bénéficiaire ou saisir un nom…"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            onChangeText(event.target.value);
            onSelectBeneficiary(null);
            setOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
        />
        {value && (
          <button
            className="beneficiary-combobox__clear"
            type="button"
            aria-label="Effacer le bénéficiaire"
            onClick={() => {
              onChangeText('');
              onSelectBeneficiary(null);
              inputRef.current?.focus();
            }}
          >
            <CloseIcon size={15} />
          </button>
        )}
      </div>

      {open && !inlineOpen && (
        <div className="beneficiary-combobox__popover" id={`${id}-listbox`} role="listbox" aria-label="Suggestions de bénéficiaires">
          {(!exactMatch || trimmed.length === 0) && (
            <button
              className="beneficiary-combobox__create-trigger"
              type="button"
              onClick={openInlineCreator}
            >
              <PlusCircleIcon size={16} />
              <span>
                {trimmed.length >= 2
                  ? `Créer « ${trimmed} » comme nouveau bénéficiaire`
                  : 'Créer un nouveau bénéficiaire'}
              </span>
            </button>
          )}

          {beneficiariesQuery.isPending && items.length === 0 && (
            <div className="beneficiary-combobox__empty">Recherche des bénéficiaires…</div>
          )}

          {items.map((item) => (
            <button
              className="beneficiary-combobox__option"
              key={item.id}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => handleSelect(item)}
            >
              <div className="beneficiary-combobox__option-main">
                <strong>{item.name}</strong>
                <span className="type-chip">{channelLabels[item.channel]}</span>
              </div>
              <small>{[item.accountNumber, item.provider].filter(Boolean).join(' · ')}</small>
            </button>
          ))}

          {!beneficiariesQuery.isPending && items.length === 0 && (
            <div className="beneficiary-combobox__empty">
              {trimmed ? `Aucun bénéficiaire enregistré pour « ${trimmed} ».` : 'Aucun bénéficiaire enregistré.'}
            </div>
          )}
        </div>
      )}

      {inlineOpen && (
        <div className="inline-beneficiary-box" role="region" aria-label="Création rapide de bénéficiaire">
          <div className="inline-beneficiary-box__header">
            <strong>Nouveau bénéficiaire</strong>
            <button
              className="inline-beneficiary-box__close"
              type="button"
              aria-label="Annuler la création du bénéficiaire"
              onClick={() => setInlineOpen(false)}
            >
              <CloseIcon size={15} />
            </button>
          </div>

          <div className="inline-beneficiary-box__grid">
            <div className="field">
              <label htmlFor={`${id}-inline-name`}>Nom complet <span aria-hidden="true">*</span></label>
              <input
                id={`${id}-inline-name`}
                type="text"
                maxLength={100}
                value={inlineName}
                onChange={(event) => {
                  setInlineName(event.target.value);
                  setInlineErrors((prev) => ({ ...prev, name: '' }));
                }}
                aria-invalid={Boolean(inlineErrors.name)}
              />
              {inlineErrors.name && <span className="field-error">{inlineErrors.name}</span>}
            </div>

            <div className="field">
              <SelectField
                id={`${id}-inline-channel`}
                label="Canal"
                required
                value={inlineChannel}
                options={channelOptions}
                onChange={(next) => setInlineChannel(next as BeneficiaryChannel)}
              />
            </div>

            <div className="field">
              <label htmlFor={`${id}-inline-account`}>{accountMeta.label} <span aria-hidden="true">*</span></label>
              <input
                id={`${id}-inline-account`}
                type="text"
                maxLength={64}
                placeholder={accountMeta.placeholder}
                value={inlineAccount}
                onChange={(event) => {
                  setInlineAccount(event.target.value);
                  setInlineErrors((prev) => ({ ...prev, accountNumber: '' }));
                }}
                aria-invalid={Boolean(inlineErrors.accountNumber)}
              />
              {inlineErrors.accountNumber && <span className="field-error">{inlineErrors.accountNumber}</span>}
            </div>

            <div className="field">
              <label htmlFor={`${id}-inline-provider`}>
                Opérateur <span className="optional-label">Optionnel</span>
              </label>
              <input
                id={`${id}-inline-provider`}
                type="text"
                maxLength={80}
                placeholder={accountMeta.providerPlaceholder}
                value={inlineProvider}
                onChange={(event) => setInlineProvider(event.target.value)}
              />
            </div>

            <div className="field">
              <SelectField
                id={`${id}-inline-country`}
                label="Pays"
                value={inlineCountry}
                options={countryOptions}
                onChange={setInlineCountry}
              />
            </div>
          </div>

          {inlineServerError && <p className="form-alert" role="alert">{inlineServerError}</p>}

          <div className="inline-beneficiary-box__actions">
            <button
              className="button button--secondary"
              type="button"
              disabled={createMutation.isPending}
              onClick={() => setInlineOpen(false)}
            >
              Annuler
            </button>
            <button
              className="button button--primary"
              type="button"
              disabled={createMutation.isPending}
              onClick={submitInlineBeneficiary}
            >
              <CheckIcon size={15} />
              {createMutation.isPending ? 'Validation…' : 'Valider le bénéficiaire'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
