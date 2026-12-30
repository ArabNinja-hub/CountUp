import type { BusinessTypeId } from './businessTypes';

/**
 * Item categories and optional extra entry fields for each business type.
 * Wording (labels, hints and choices) lives in `src/i18n/businessEntryText.ts`
 * for English, Bemba and Nyanja, keyed by the ids in this file.
 */
export const ENTRY_CATEGORY_IDS = [
  'phones_new',
  'phones_used',
  'chargers_cables',
  'cases_screen_protectors',
  'earphones_speakers',
  'power_banks',
  'accessories',
  'cement',
  'bricks_blocks',
  'timber_boards',
  'paint',
  'plumbing_fittings',
  'electrical',
  'tools',
  'roofing',
  'food_staples',
  'drinks',
  'snacks',
  'household',
  'toiletries',
  'baby_care',
  'frozen',
  'engine',
  'brakes',
  'suspension',
  'filters',
  'body_panels',
  'tyres_tubes',
  'oils_fluids',
  'men',
  'women',
  'kids',
  'shoes',
  'bags',
  'tablets_capsules',
  'syrups_suspensions',
  'injections',
  'first_aid',
  'skin_care',
  'medical_supplies',
  'beverages',
  'food',
  'building',
  'personal_care',
  'stationery',
  'everyday_goods',
  'food_drinks',
  'electronics',
  'other',
] as const;

export type EntryCategoryId = (typeof ENTRY_CATEGORY_IDS)[number];

export const ENTRY_FIELD_IDS = [
  'brand',
  'model',
  'storage_ram',
  'colour',
  'condition',
  'imei_serial',
  'size_spec',
  'colour_finish',
  'pack_size',
  'expiry_date',
  'part_number',
  'vehicle_make_model',
  'size',
  'strength',
  'batch_number',
  'pack_carton_size',
  'size_colour',
  'details',
] as const;

export type EntryFieldId = (typeof ENTRY_FIELD_IDS)[number];

export const ENTRY_FIELD_OPTION_IDS = ['new', 'used'] as const;
export type EntryFieldOptionId = (typeof ENTRY_FIELD_OPTION_IDS)[number];

export const ENTRY_CATEGORY_MAX_LENGTH = 80;
export const ENTRY_FIELD_VALUE_MAX_LENGTH = 200;
export const ENTRY_DETAILS_MAX_KEYS = 20;
export const ENTRY_DETAILS_MAX_BYTES = 4000;

export interface BusinessEntryField {
  id: EntryFieldId;
  kind: 'text' | 'choice';
  maxLength: number;
  /** Choice ids, in display order. Only used when `kind` is `choice`. */
  options?: readonly EntryFieldOptionId[];
}

export interface BusinessEntryConfig {
  /** Preset categories for this business type. Empty means the shop types its own. */
  categories: readonly EntryCategoryId[];
  fields: readonly BusinessEntryField[];
  /** Always true today. Kept explicit so older saved shops can still add a category. */
  allowCustomCategory: boolean;
}

const field = (
  id: EntryFieldId,
  kind: BusinessEntryField['kind'] = 'text',
  maxLength = ENTRY_FIELD_VALUE_MAX_LENGTH,
  options?: readonly EntryFieldOptionId[]
): BusinessEntryField => ({ id, kind, maxLength, ...(options ? { options } : {}) });

const generalRetail: BusinessEntryConfig = {
  categories: [
    'everyday_goods',
    'food_drinks',
    'household',
    'personal_care',
    'electronics',
    'stationery',
    'other',
  ],
  fields: [field('brand', 'text', 60), field('size_colour', 'text', 60)],
  allowCustomCategory: true,
};

export const businessEntryTypes: Record<BusinessTypeId, BusinessEntryConfig> = {
  phone_electronics: {
    categories: [
      'phones_new',
      'phones_used',
      'chargers_cables',
      'cases_screen_protectors',
      'earphones_speakers',
      'power_banks',
      'accessories',
      'other',
    ],
    fields: [
      field('brand', 'text', 60),
      field('model', 'text', 60),
      field('storage_ram', 'text', 40),
      field('colour', 'text', 40),
      field('condition', 'choice', 10, ['new', 'used']),
      field('imei_serial', 'text', 40),
    ],
    allowCustomCategory: true,
  },
  hardware_building: {
    categories: [
      'cement',
      'bricks_blocks',
      'timber_boards',
      'paint',
      'plumbing_fittings',
      'electrical',
      'tools',
      'roofing',
    ],
    fields: [field('size_spec', 'text', 60), field('colour_finish', 'text', 40)],
    allowCustomCategory: true,
  },
  grocery_supermarket: {
    categories: [
      'food_staples',
      'drinks',
      'snacks',
      'household',
      'toiletries',
      'baby_care',
      'frozen',
    ],
    fields: [field('pack_size', 'text', 40), field('expiry_date', 'text', 20)],
    allowCustomCategory: true,
  },
  automotive_spare_parts: {
    categories: [
      'engine',
      'brakes',
      'suspension',
      'electrical',
      'filters',
      'body_panels',
      'tyres_tubes',
      'oils_fluids',
    ],
    fields: [
      field('part_number', 'text', 60),
      field('vehicle_make_model', 'text', 80),
      field('condition', 'choice', 10, ['new', 'used']),
    ],
    allowCustomCategory: true,
  },
  clothing_boutique: {
    categories: ['men', 'women', 'kids', 'shoes', 'bags', 'accessories'],
    fields: [field('size', 'text', 30), field('colour', 'text', 40), field('brand', 'text', 60)],
    allowCustomCategory: true,
  },
  pharmacy: {
    categories: [
      'tablets_capsules',
      'syrups_suspensions',
      'injections',
      'first_aid',
      'baby_care',
      'skin_care',
      'medical_supplies',
    ],
    fields: [
      field('strength', 'text', 40),
      field('pack_size', 'text', 40),
      field('batch_number', 'text', 60),
      field('expiry_date', 'text', 20),
    ],
    allowCustomCategory: true,
  },
  wholesale_distribution: {
    categories: ['beverages', 'food', 'household', 'building', 'personal_care', 'stationery'],
    fields: [field('pack_carton_size', 'text', 40)],
    allowCustomCategory: true,
  },
  general_retail: generalRetail,
  other: {
    categories: [],
    fields: [field('details', 'text', ENTRY_FIELD_VALUE_MAX_LENGTH)],
    allowCustomCategory: true,
  },
  // Legacy types keep the General Retail entry choices so saved shops do not break.
  restaurant_takeaway: generalRetail,
  salon_barbershop: generalRetail,
};

export function getBusinessEntryConfig(
  businessType: BusinessTypeId | null | undefined
): BusinessEntryConfig {
  return businessEntryTypes[businessType ?? 'general_retail'] ?? businessEntryTypes.general_retail;
}

export function isEntryCategoryId(value: unknown): value is EntryCategoryId {
  return typeof value === 'string' && (ENTRY_CATEGORY_IDS as readonly string[]).includes(value);
}

export function isEntryFieldId(value: unknown): value is EntryFieldId {
  return typeof value === 'string' && (ENTRY_FIELD_IDS as readonly string[]).includes(value);
}

/** Trims and caps a category value. Unknown text is kept as the shop typed it. */
export function normalizeEntryCategory(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, ENTRY_CATEGORY_MAX_LENGTH);
}

/** Keeps only short plain string values, for the `items.details` JSONB object. */
export function normalizeEntryDetails(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  let count = 0;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (count >= ENTRY_DETAILS_MAX_KEYS) break;
    if (typeof key !== 'string' || !isEntryFieldId(key)) continue;
    if (typeof raw !== 'string') continue;
    const text = raw.trim().slice(0, ENTRY_FIELD_VALUE_MAX_LENGTH);
    if (!text) continue;
    out[key] = text;
    count += 1;
  }
  return out;
}
