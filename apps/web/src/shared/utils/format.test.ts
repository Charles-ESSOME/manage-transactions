import { describe, expect, it } from 'vitest';
import { formatAmount, formatDate } from './format';

/** Compare readable output without depending on the exact grouping space. */
const normalize = (value: string) => value.replace(/[\s\u00a0\u202f]/g, ' ');
const amount = (value: string, currency: Parameters<typeof formatAmount>[1]) =>
  normalize(formatAmount(value, currency));

describe('formatAmount', () => {
  it('keeps two decimal places for XAF, which CLDR would round to a whole number', () => {
    // Intl with { style: 'currency', currency: 'XAF' } would render 125.50 as 126 FCFA.
    expect(amount('125.50', 'XAF')).toBe('125.50 FCFA');
    expect(amount('1.50', 'XAF')).toBe('1.50 FCFA');
    expect(amount('0.01', 'XOF')).toBe('0.01 FCFA');
  });

  it('does not alter an amount beyond floating-point precision', () => {
    // Number('999999999999.99') already loses precision, so the amount string must stay exact.
    expect(amount('999999999999.99', 'EUR')).toBe('€999,999,999,999.99');
  });

  it('groups thousands, including four-digit values', () => {
    expect(amount('8220.60', 'XAF')).toBe('8,220.60 FCFA');
    expect(amount('1096.08', 'USD')).toBe('$1,096.08');
  });

  it('pads missing decimals and normalizes leading zeroes', () => {
    expect(amount('12.5', 'EUR')).toBe('€12.50');
    expect(amount('7', 'USD')).toBe('$7.00');
    expect(amount('0012.50', 'EUR')).toBe('€12.50');
  });

  it('returns unexpected input unchanged instead of throwing', () => {
    expect(amount('pas-un-montant', 'XAF')).toBe('pas-un-montant FCFA');
  });
});

describe('formatDate', () => {
  it('returns an invalid-date label instead of throwing', () => {
    expect(formatDate('not-a-date')).toBe('Invalid date');
  });
});
