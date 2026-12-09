import type { Currency } from '../../features/transactions/schemas/transaction.schemas';

const FRACTION_DIGITS = 2;
const AMOUNT_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

/**
 * XAF et XOF ont zéro décimale dans la CLDR : `Intl` arrondirait 125,50 à « 126 FCFA ».
 * Le suffixe est donc posé à la main pour garder les deux décimales sur toutes les devises.
 */
const CURRENCY_SUFFIX: Record<Currency, string> = {
  XAF: 'FCFA',
  XOF: 'FCFA',
  EUR: '€',
  USD: '$',
};

// `always` : par défaut `fr-FR` ne groupe pas les nombres à 4 chiffres, ce qui donnerait « 8220,60 ».
const groupingFormat = new Intl.NumberFormat('fr-FR', { useGrouping: 'always' });

/** Espace insécable avant le symbole : la typographie française l'impose et évite un retour à la ligne. */
const NBSP = '\u00A0';

/**
 * L'API renvoie `amount` en chaîne décimale pour qu'aucun montant ne transite par un flottant.
 * On ne confie donc à `Intl` que le groupement de la partie entière, via un `BigInt` exact,
 * et jamais la valeur monétaire elle-même.
 */
export function formatAmount(amount: string, currency: Currency): string {
  const suffix = CURRENCY_SUFFIX[currency];
  const parsed = AMOUNT_PATTERN.exec(amount.trim());
  if (!parsed) return `${amount}${NBSP}${suffix}`;

  const [, whole = '0', fraction = ''] = parsed;
  const grouped = groupingFormat.format(BigInt(whole));
  return `${grouped},${fraction.padEnd(FRACTION_DIGITS, '0')}${NBSP}${suffix}`;
}

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date invalide';
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
