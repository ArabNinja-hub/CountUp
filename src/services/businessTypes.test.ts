import { describe, expect, it } from 'vitest';
import {
  BUSINESS_TYPE_IDS,
  DEFAULT_BUSINESS_TYPE,
  isBusinessTypeId,
  validateBusinessTypeSelection,
} from '../../shared/businessTypes';

describe('business type selection', () => {
  it('accepts every listed business type', () => {
    for (const id of BUSINESS_TYPE_IDS) {
      const result = validateBusinessTypeSelection({
        businessType: id,
        businessTypeOther: id === 'other' ? 'Printing and stationery' : undefined,
      });
      expect(result.businessType).toBe(id);
      expect(result.confirmed).toBe(true);
    }
  });

  it('keeps older clients working with the default type, unconfirmed', () => {
    expect(validateBusinessTypeSelection({})).toEqual({
      businessType: DEFAULT_BUSINESS_TYPE,
      businessTypeOther: null,
      confirmed: false,
    });
  });

  it('rejects an unknown type', () => {
    expect(() => validateBusinessTypeSelection({ businessType: 'spaceport' })).toThrow(
      'Choose a valid business type.'
    );
    expect(isBusinessTypeId('spaceport')).toBe(false);
  });

  it('requires plain text for Other and drops it for other types', () => {
    expect(() => validateBusinessTypeSelection({ businessType: 'other' })).toThrow(
      'Tell us what kind of business you operate.'
    );
    expect(() =>
      validateBusinessTypeSelection({ businessType: 'other', businessTypeOther: '   ' })
    ).toThrow('Tell us what kind of business you operate.');
    expect(
      validateBusinessTypeSelection({ businessType: 'other', businessTypeOther: '  Tailor  ' })
        .businessTypeOther
    ).toBe('Tailor');
    expect(
      validateBusinessTypeSelection({ businessType: 'grocery_supermarket', businessTypeOther: 'x' })
        .businessTypeOther
    ).toBeNull();
  });

  it('limits the Other text length', () => {
    expect(() =>
      validateBusinessTypeSelection({ businessType: 'other', businessTypeOther: 'a'.repeat(81) })
    ).toThrow('Keep the business description under 80 characters.');
  });
});
