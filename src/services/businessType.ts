import {
  isBusinessTypeId,
  isBusinessTypeSalesMode,
  type BusinessTypeId,
  type BusinessTypeSalesMode,
} from '../../shared/businessTypes';
import { isSupabaseConfigured, supabase } from '../supabase/client';
import { getPendingSalesMode, setPendingSalesMode } from './businessTypeDraft';

export interface ShopBusinessType {
  businessType: BusinessTypeId;
  other: string;
  salesMode: BusinessTypeSalesMode | null;
  confirmed: boolean;
}

interface BusinessTypeRow {
  business_type?: string | null;
  business_type_other?: string | null;
  business_type_sales_mode?: string | null;
  business_type_confirmed?: boolean | null;
}

/** Reads this shop's saved business type. Returns null when offline or not ready. */
export async function fetchShopBusinessType(shopId: string): Promise<ShopBusinessType | null> {
  if (!isSupabaseConfigured() || !shopId) return null;
  const { data, error } = await supabase
    .from('shops')
    .select('business_type, business_type_other, business_type_sales_mode, business_type_confirmed')
    .eq('id', shopId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as BusinessTypeRow;
  const businessType = isBusinessTypeId(row.business_type) ? row.business_type : 'general_retail';
  return {
    businessType,
    other: row.business_type_other ?? '',
    salesMode:
      businessType === 'other' && isBusinessTypeSalesMode(row.business_type_sales_mode)
        ? row.business_type_sales_mode
        : null,
    confirmed: row.business_type_confirmed === true,
  };
}

/** Saves the signed-in owner's business type on the server. Needs a connection. */
export async function saveShopBusinessType(
  businessType: BusinessTypeId,
  other?: string,
  salesMode?: BusinessTypeSalesMode
): Promise<void> {
  const chosenMode =
    businessType === 'other' ? (salesMode ?? getPendingSalesMode() ?? undefined) : undefined;
  const { error } = await supabase.rpc('set_shop_business_type', {
    p_business_type: businessType,
    p_other: businessType === 'other' ? (other ?? null) : null,
    p_sales_mode: businessType === 'other' ? (chosenMode ?? null) : null,
  });
  if (error) {
    throw new Error('Could not save your business type. Check your connection, then try again.');
  }
  setPendingSalesMode(null);
}
