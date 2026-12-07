import type { Currency } from '../../features/transactions/api/transactions.api';

const decimalParts = new Intl.NumberFormat('fr-FR').formatToParts(1.1);
const decimalSeparator = decimalParts.find((part) => part.type === 'decimal')?.value ?? ',';

export function formatMoney(amount: string, currency: Currency): string {
  const [integer = '0', fraction = ''] = amount.split('.');
  const formatter = new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency, currencyDisplay: 'code',
    minimumFractionDigits: fraction.length, maximumFractionDigits: 2,
  });
  const parts = formatter.formatToParts(BigInt(integer));
  const lastNumericPart = parts.reduce((last, part, index) =>
    part.type === 'integer' || part.type === 'group' ? index : last, -1);
  return parts.map((part, index) => {
    if (index !== lastNumericPart) return part.value;
    return `${part.value}${fraction.length > 0 ? `${decimalSeparator}${fraction}` : ''}`;
  }).join('');
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function formatDateOnly(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(value));
}
