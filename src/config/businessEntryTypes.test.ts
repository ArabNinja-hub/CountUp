import { describe, expect, it } from 'vitest';
import { BUSINESS_TYPE_IDS, LEGACY_BUSINESS_TYPE_IDS } from '../../shared/businessTypes';
import {
  businessEntryTypes,
  ENTRY_CATEGORY_IDS,
  ENTRY_FIELD_IDS,
  ENTRY_FIELD_OPTION_IDS,
  getBusinessEntryConfig,
  normalizeEntryCategory,
  normalizeEntryDetails,
} from '../../shared/businessEntryTypes';

describe('business entry types config', () => {
  it('covers every business type id and keeps legacy types usable', () => {
    expect(Object.keys(businessEntryTypes).sort()).toEqual([...BUSINESS_TYPE_IDS].sort());
    for (const type of BUSINESS_TYPE_IDS) {
      const config = businessEntryTypes[type];
      expect(config, `missing config for ${type}`).toBeTruthy();
      expect(config.allowCustomCategory).toBe(true);
      if (type === 'other') {
        expect(config.categories).toEqual([]);
      } else {
        expect(config.categories.length).toBeGreaterThanOrEqual(6);
      }
      expect(config.fields.length).toBeGreaterThanOrEqual(1);
      expect(config.fields.length).toBeLessThanOrEqual(6);
      for (const category of config.categories) {
        expect(ENTRY_CATEGORY_IDS).toContain(category);
      }
      for (const field of config.fields) {
        expect(ENTRY_FIELD_IDS).toContain(field.id);
        expect(field.kind === 'text' || field.kind === 'choice').toBe(true);
        expect(field.maxLength).toBeGreaterThan(0);
        expect(field.maxLength).toBeLessThanOrEqual(200);
        if (field.kind === 'choice') {
          expect(field.options?.length ?? 0).toBeGreaterThan(1);
          for (const option of field.options ?? []) {
            expect(ENTRY_FIELD_OPTION_IDS).toContain(option);
          }
        } else {
          expect(field.options).toBeUndefined();
        }
      }
    }
  });

  it('does not offer the legacy restaurant and salon types in the picker', () => {
    expect(LEGACY_BUSINESS_TYPE_IDS).toEqual(['restaurant_takeaway', 'salon_barbershop']);
    for (const legacy of LEGACY_BUSINESS_TYPE_IDS) {
      expect(businessEntryTypes[legacy]).toEqual(businessEntryTypes.general_retail);
    }
  });

  it('gives each product type its expected starting categories and fields', () => {
    expect(businessEntryTypes.phone_electronics.categories).toContain('phones_new');
    expect(businessEntryTypes.phone_electronics.fields.map((f) => f.id)).toContain('imei_serial');
    expect(businessEntryTypes.hardware_building.categories).toContain('cement');
    expect(businessEntryTypes.hardware_building.fields.map((f) => f.id)).toContain('size_spec');
    expect(businessEntryTypes.pharmacy.fields.map((f) => f.id)).toContain('batch_number');
    expect(businessEntryTypes.other.fields.map((f) => f.id)).toEqual(['details']);
    expect(getBusinessEntryConfig('phone_electronics')).toBe(businessEntryTypes.phone_electronics);
    expect(getBusinessEntryConfig('unknown' as never)).toBe(businessEntryTypes.general_retail);
  });

  it('normalizes category and details for storage', () => {
    expect(normalizeEntryCategory('  Phones (new)  ')).toBe('Phones (new)');
    expect(normalizeEntryCategory('x'.repeat(200))).toHaveLength(80);
    expect(normalizeEntryCategory(undefined)).toBe('');
    expect(
      normalizeEntryDetails({
        imei_serial: ' 356789012345678 ',
        brand: '',
        unknown: 'keep out',
        nested: { a: 1 },
      })
    ).toEqual({ imei_serial: '356789012345678' });
    expect(normalizeEntryDetails(null)).toEqual({});
  });
});
