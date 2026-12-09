import type { Currency } from '../../features/transactions/schemas/transaction.schemas';

const FRACTION_DIGITS = 2;
const AMOUNT_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

/**
 * CLDR treats XAF and XOF as zero-decimal currencies, so Intl would round 125.50 to 126 FCFA.
 * Add the suffix manually to retain two decimal places for every currency.
 */
const CURRENCY_SUFFIX: Record<Currency, string> = {
  XAF: 'FCFA',
  XOF: 'FCFA',
  EUR: '€',
  USD: '$',
};

const groupingFormat = new Intl.NumberFormat('en-US', { useGrouping: 'always' });

const NBSP = '\u00A0';

/**
 * The API returns `amount` as a decimal string so monetary values never pass through floating point.
 * Intl only groups the integer part, using BigInt for exactness; the monetary value itself
 * is never converted to a JavaScript number.
 */
export function formatAmount(amount: string, currency: Currency): string {
  const suffix = CURRENCY_SUFFIX[currency];
  const parsed = AMOUNT_PATTERN.exec(amount.trim());
  if (!parsed) return `${amount}${NBSP}${suffix}`;

  const [, whole = '0', fraction = ''] = parsed;
  const grouped = groupingFormat.format(BigInt(whole));
  const formattedAmount = `${grouped}.${fraction.padEnd(FRACTION_DIGITS, '0')}`;
  return currency === 'EUR' || currency === 'USD'
    ? `${suffix}${formattedAmount}`
    : `${formattedAmount}${NBSP}${suffix}`;
}

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
