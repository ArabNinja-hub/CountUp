import { describe, expect, it } from 'vitest';
import {
  BUSINESS_TYPE_CHOICE_IDS,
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
        businessTypeSalesMode: id === 'other' ? 'both' : undefined,
      });
      expect(result.businessType).toBe(id);
      expect(result.confirmed).toBe(true);
    }
  });

  it('offers only the nine bookkeeping-focused choices', () => {
    expect(BUSINESS_TYPE_CHOICE_IDS).toEqual([
      'general_retail',
      'phone_electronics',
      'hardware_building',
      'grocery_supermarket',
      'automotive_spare_parts',
      'wholesale_distribution',
      'clothing_boutique',
      'pharmacy',
      'other',
    ]);
    expect(BUSINESS_TYPE_CHOICE_IDS).not.toContain('restaurant_takeaway');
    expect(BUSINESS_TYPE_CHOICE_IDS).not.toContain('salon_barbershop');
  });

  it('keeps older clients working with the default type, unconfirmed', () => {
    expect(validateBusinessTypeSelection({})).toEqual({
      businessType: DEFAULT_BUSINESS_TYPE,
      businessTypeOther: null,
      businessTypeSalesMode: null,
      confirmed: false,
    });
  });

  it('rejects an unknown type', () => {
    expect(() => validateBusinessTypeSelection({ businessType: 'spaceport' })).toThrow(
      'Choose a valid business type.'
    );
    expect(isBusinessTypeId('spaceport')).toBe(false);
  });

  it('keeps legacy restaurant and salon ids readable', () => {
    expect(isBusinessTypeId('restaurant_takeaway')).toBe(true);
    expect(isBusinessTypeId('salon_barbershop')).toBe(true);
  });

  it('requires plain text and a sales mode for Other', () => {
    expect(() => validateBusinessTypeSelection({ businessType: 'other' })).toThrow(
      'Tell us what kind of business you operate.'
    );
    expect(() =>
      validateBusinessTypeSelection({ businessType: 'other', businessTypeOther: '   ' })
    ).toThrow('Tell us what kind of business you operate.');
    expect(() =>
      validateBusinessTypeSelection({
        businessType: 'other',
        businessTypeOther: 'Tailor',
      })
    ).toThrow('Choose whether you sell products, services or both.');
    expect(() =>
      validateBusinessTypeSelection({
        businessType: 'other',
        businessTypeOther: 'Tailor',
        businessTypeSalesMode: 'rentals',
      })
    ).toThrow('Choose whether you sell products, services or both.');
    for (const mode of ['products', 'services', 'both'] as const) {
      expect(
        validateBusinessTypeSelection({
          businessType: 'other',
          businessTypeOther: 'Tailor',
          businessTypeSalesMode: mode,
        })
      ).toEqual({
        businessType: 'other',
        businessTypeOther: 'Tailor',
        businessTypeSalesMode: mode,
        confirmed: true,
      });
    }
  });

  it('drops the Other text and sales mode for other types', () => {
    const result = validateBusinessTypeSelection({
      businessType: 'grocery_supermarket',
      businessTypeOther: 'x',
      businessTypeSalesMode: 'services',
    });
    expect(result.businessTypeOther).toBeNull();
    expect(result.businessTypeSalesMode).toBeNull();
  });

  it('trims the Other text and limits its length', () => {
    const result = validateBusinessTypeSelection({
      businessType: 'other',
      businessTypeOther: '  Tailor  ',
      businessTypeSalesMode: 'services',
    });
    expect(result.businessTypeOther).toBe('Tailor');
    expect(() =>
      validateBusinessTypeSelection({
        businessType: 'other',
        businessTypeOther: 'a'.repeat(81),
        businessTypeSalesMode: 'products',
      })
    ).toThrow('Keep the business description under 80 characters.');
  });
});
