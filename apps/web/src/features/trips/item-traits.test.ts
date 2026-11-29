import { describe, expect, it } from 'vitest';
import { formatItemFlags, itemTraitNames, parseItemFlags } from './item-traits';

const none = { carryOnOnly: false, fragile: false, tsaLiquid: false, battery: false };

describe('bitová maska ItemTraits', () => {
  it('rozloží seznam příznaků z API a ignoruje neznámé', () => {
    expect(itemTraitNames('Fragile, Battery')).toEqual(['Fragile', 'Battery']);
    expect(itemTraitNames('None')).toEqual([]);
    expect(itemTraitNames('Fragile, Unknown')).toEqual(['Fragile']);
  });

  it('naplní checkboxy formuláře', () => {
    expect(parseItemFlags('CarryOnOnly, TsaLiquid')).toEqual({
      ...none,
      carryOnOnly: true,
      tsaLiquid: true,
    });
  });

  it('prázdný výběr pošle jako None', () => {
    expect(formatItemFlags(none)).toBe('None');
  });

  it('formulář → API → formulář vrátí stejné hodnoty', () => {
    const values = { ...none, fragile: true, battery: true };
    expect(parseItemFlags(formatItemFlags(values))).toEqual(values);
  });
});
