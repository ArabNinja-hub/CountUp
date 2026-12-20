/**
 * One shared list of business types. The app, the sign-up function and the
 * database use the same ids, so one shop can be read by every layer.
 *
 * Business types are now focused on product-based bookkeeping. The old
 * restaurant and salon ids stay in the list so saved shops and older app
 * versions keep working. They are no longer offered to new shops.
 */
export const BUSINESS_TYPE_IDS = [
  'general_retail',
  'phone_electronics',
  'hardware_building',
  'grocery_supermarket',
  'automotive_spare_parts',
  'restaurant_takeaway',
  'salon_barbershop',
  'wholesale_distribution',
  'clothing_boutique',
  'pharmacy',
  'other',
] as const;

export type BusinessTypeId = (typeof BUSINESS_TYPE_IDS)[number];

/** Old ids kept for saved data only. Never shown in the picker. */
export const LEGACY_BUSINESS_TYPE_IDS: readonly BusinessTypeId[] = [
  'restaurant_takeaway',
  'salon_barbershop',
];

/** The choices offered to new shops, in display order. */
export const BUSINESS_TYPE_CHOICE_IDS: readonly BusinessTypeId[] = [
  'general_retail',
  'phone_electronics',
  'hardware_building',
  'grocery_supermarket',
  'automotive_spare_parts',
  'wholesale_distribution',
  'clothing_boutique',
  'pharmacy',
  'other',
];

/** What an "Other" business mainly sells. */
export const SALES_MODE_IDS = ['products', 'services', 'both'] as const;
export type BusinessTypeSalesMode = (typeof SALES_MODE_IDS)[number];

export function isBusinessTypeSalesMode(value: unknown): value is BusinessTypeSalesMode {
  return typeof value === 'string' && (SALES_MODE_IDS as readonly string[]).includes(value);
}

export const DEFAULT_BUSINESS_TYPE: BusinessTypeId = 'general_retail';
export const BUSINESS_TYPE_OTHER_MAX_LENGTH = 80;

export function isBusinessTypeId(value: unknown): value is BusinessTypeId {
  return typeof value === 'string' && (BUSINESS_TYPE_IDS as readonly string[]).includes(value);
}

export function isOfferedBusinessType(value: unknown): value is BusinessTypeId {
  return (
    typeof value === 'string' && (BUSINESS_TYPE_CHOICE_IDS as readonly string[]).includes(value)
  );
}

export interface BusinessTypeSelection {
  businessType: BusinessTypeId;
  businessTypeOther: string | null;
  businessTypeSalesMode: BusinessTypeSalesMode | null;
  /** False only when an older app version sent no type. */
  confirmed: boolean;
}

/**
 * Checks a business-type choice. An empty type means an older app version, so
 * it falls back to General Retail and stays unconfirmed. Any other unknown
 * value is rejected with a plain message.
 */
export function validateBusinessTypeSelection(input: {
  businessType?: unknown;
  businessTypeOther?: unknown;
  businessTypeSalesMode?: unknown;
}): BusinessTypeSelection {
  const rawType = typeof input.businessType === 'string' ? input.businessType.trim() : '';
  if (!rawType) {
    return {
      businessType: DEFAULT_BUSINESS_TYPE,
      businessTypeOther: null,
      businessTypeSalesMode: null,
      confirmed: false,
    };
  }
  if (!isBusinessTypeId(rawType)) {
    throw new Error('Choose a valid business type.');
  }

  const rawOther =
    typeof input.businessTypeOther === 'string' ? input.businessTypeOther.trim() : '';
  if (rawType === 'other') {
    if (!rawOther) {
      throw new Error('Tell us what kind of business you operate.');
    }
    if (rawOther.length > BUSINESS_TYPE_OTHER_MAX_LENGTH) {
      throw new Error(
        `Keep the business description under ${BUSINESS_TYPE_OTHER_MAX_LENGTH} characters.`
      );
    }
    const rawMode =
      typeof input.businessTypeSalesMode === 'string' ? input.businessTypeSalesMode.trim() : '';
    if (!isBusinessTypeSalesMode(rawMode)) {
      throw new Error('Choose whether you sell products, services or both.');
    }
    return {
      businessType: rawType,
      businessTypeOther: rawOther,
      businessTypeSalesMode: rawMode,
      confirmed: true,
    };
  }

  return {
    businessType: rawType,
    businessTypeOther: null,
    businessTypeSalesMode: null,
    confirmed: true,
  };
}
