import { describe, expect, it } from 'vitest';
import { formatKilograms, formatWeight } from './format';

// Intl dává mezi číslo a jednotku i do tisíců úzké nedělitelné mezery – porovnáváme bez nich.
const normalize = (text: string) => text.replace(/\s/g, ' ');

describe('formatWeight', () => {
  it('nulu, zápornou i neplatnou hodnotu zobrazí jako pomlčku', () => {
    expect(formatWeight(0)).toBe('—');
    expect(formatWeight(-5)).toBe('—');
    expect(formatWeight(Number.NaN)).toBe('—');
  });

  it('pod kilogram nechá gramy', () => {
    expect(formatWeight(999.4)).toBe('999 g');
  });

  it('od kilogramu přepne na kg se dvěma desetinnými místy podle jazyka', () => {
    expect(formatWeight(1234)).toBe('1,23 kg');
    expect(formatWeight(1234, 'en-US')).toBe('1.23 kg');
    expect(normalize(formatWeight(12_500_000, 'cs-CZ'))).toBe('12 500 kg');
  });
});

describe('formatKilograms', () => {
  it('naformátuje limit podle jazyka', () => {
    expect(formatKilograms(7.5)).toBe('7,5 kg');
    expect(formatKilograms(23, 'en-US')).toBe('23 kg');
  });
});
