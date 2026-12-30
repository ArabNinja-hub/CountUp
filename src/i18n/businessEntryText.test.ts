import { describe, expect, it } from 'vitest';
import type { Language } from '../types';
import { BUSINESS_TYPE_IDS } from '../../shared/businessTypes';
import {
  businessEntryTypes,
  ENTRY_CATEGORY_IDS,
  ENTRY_FIELD_IDS,
  ENTRY_FIELD_OPTION_IDS,
} from '../../shared/businessEntryTypes';
import { businessEntryCopy } from './businessEntryText';

const languages: Language[] = ['en', 'bem', 'nya'];

describe('business entry copy in all three languages', () => {
  it('has every new label, hint and placeholder in English, Bemba and Nyanja', () => {
    for (const language of languages) {
      const copy = businessEntryCopy[language];
      expect(copy, `missing copy for ${language}`).toBeTruthy();

      const uiLabels = [
        copy.categoryLabel,
        copy.categoryHint,
        copy.otherCategory,
        copy.customCategoryLabel,
        copy.customCategoryPlaceholder,
        copy.fieldsSectionLabel,
        copy.fieldsHint,
        copy.choiceHint,
        copy.categoryRowLabel,
        copy.detailsRowLabel,
      ];
      for (const label of uiLabels) {
        expect(label.trim().length, `${language} has an empty UI label`).toBeGreaterThan(0);
      }

      for (const categoryId of ENTRY_CATEGORY_IDS) {
        const label = copy.categories[categoryId];
        expect(label?.trim().length, `${language} missing category ${categoryId}`).toBeGreaterThan(
          0
        );
      }

      for (const fieldId of ENTRY_FIELD_IDS) {
        const fieldCopy = copy.fields[fieldId];
        expect(
          fieldCopy?.label.trim().length,
          `${language} missing field ${fieldId}`
        ).toBeGreaterThan(0);
        expect(
          fieldCopy?.placeholder.trim().length,
          `${language} missing placeholder for ${fieldId}`
        ).toBeGreaterThan(0);
      }

      for (const optionId of ENTRY_FIELD_OPTION_IDS) {
        expect(
          copy.fieldOptions[optionId]?.trim().length,
          `${language} missing choice ${optionId}`
        ).toBeGreaterThan(0);
      }
    }
  });

  it('provides copy for every category and field referenced by every business type', () => {
    for (const language of languages) {
      const copy = businessEntryCopy[language];
      for (const type of BUSINESS_TYPE_IDS) {
        const config = businessEntryTypes[type];
        for (const category of config.categories) {
          expect(copy.categories[category].trim().length).toBeGreaterThan(0);
        }
        for (const field of config.fields) {
          expect(copy.fields[field.id].label.trim().length).toBeGreaterThan(0);
          expect(copy.fields[field.id].placeholder.trim().length).toBeGreaterThan(0);
          for (const option of field.options ?? []) {
            expect(copy.fieldOptions[option].trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});
