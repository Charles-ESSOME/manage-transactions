import { describe, expect, it } from 'vitest';
import { formatAmount, formatDate } from './format';

/** `Intl` groupe avec U+202F : on compare la forme lisible, pas l'espace exact. */
const normalize = (value: string) => value.replace(/[\s\u00a0\u202f]/g, ' ');
const amount = (value: string, currency: Parameters<typeof formatAmount>[1]) =>
  normalize(formatAmount(value, currency));

describe('formatAmount', () => {
  it('garde les deux décimales en XAF, que la CLDR arrondirait à l’unité', () => {
    // Intl avec { style: 'currency', currency: 'XAF' } rendrait « 126 FCFA » pour 125.50.
    expect(amount('125.50', 'XAF')).toBe('125,50 FCFA');
    expect(amount('1.50', 'XAF')).toBe('1,50 FCFA');
    expect(amount('0.01', 'XOF')).toBe('0,01 FCFA');
  });

  it('n’altère pas un montant au-delà de la précision d’un flottant', () => {
    // Number('999999999999.99') perd déjà de l’exactitude : la chaîne ne doit jamais être convertie.
    expect(amount('999999999999.99', 'EUR')).toBe('999 999 999 999,99 €');
  });

  it('groupe les milliers, y compris sur quatre chiffres', () => {
    // `fr-FR` laisse « 8220,60 » sans séparateur par défaut : useGrouping doit valoir 'always'.
    expect(amount('8220.60', 'XAF')).toBe('8 220,60 FCFA');
    expect(amount('1096.08', 'USD')).toBe('1 096,08 $');
  });

  it('complète une décimale manquante et normalise les zéros de tête', () => {
    expect(amount('12.5', 'EUR')).toBe('12,50 €');
    expect(amount('7', 'USD')).toBe('7,00 $');
    expect(amount('0012.50', 'EUR')).toBe('12,50 €');
  });

  it('rend une valeur inattendue telle quelle plutôt que de lever', () => {
    expect(amount('pas-un-montant', 'XAF')).toBe('pas-un-montant FCFA');
  });
});

describe('formatDate', () => {
  it('signale une date invalide sans lever', () => {
    expect(formatDate('pas-une-date')).toBe('Date invalide');
  });
});
