import { useEffect, useSyncExternalStore } from 'react';
import {
  DEFAULT_BUSINESS_TYPE,
  isBusinessTypeSalesMode,
  type BusinessTypeId,
  type BusinessTypeSalesMode,
} from '../../shared/businessTypes';
import {
  getIndustryExperience,
  industryExperience,
  type IndustryExperience,
} from '../config/industryExperience';
import { fetchShopBusinessType } from './businessType';

interface IndustrySnapshot {
  shopId: string | null;
  businessType: BusinessTypeId;
  other: string;
  salesMode: BusinessTypeSalesMode | null;
  confirmed: boolean;
  loaded: boolean;
}

const CACHE_PREFIX = 'countup_business_type_';
let snapshot: IndustrySnapshot = {
  shopId: null,
  businessType: DEFAULT_BUSINESS_TYPE,
  other: '',
  salesMode: null,
  confirmed: false,
  loaded: false,
};
const listeners = new Set<() => void>();
let inFlightFor: string | null = null;

function emit(next: IndustrySnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function rememberInCache(next: IndustrySnapshot) {
  if (!next.shopId) return;
  try {
    localStorage.setItem(
      `${CACHE_PREFIX}${next.shopId}`,
      JSON.stringify({
        businessType: next.businessType,
        other: next.other,
        salesMode: next.salesMode,
        confirmed: next.confirmed,
      })
    );
  } catch {
    // Storage can be blocked. The server value still loads on the next visit.
  }
}

function readFromCache(shopId: string): {
  businessType: BusinessTypeId;
  other: string;
  salesMode: BusinessTypeSalesMode | null;
  confirmed: boolean;
} | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${shopId}`);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<IndustrySnapshot>;
    if (typeof value.businessType !== 'string') return null;
    const businessType = industryExperience[value.businessType as BusinessTypeId]
      ? (value.businessType as BusinessTypeId)
      : DEFAULT_BUSINESS_TYPE;
    return {
      businessType,
      other: typeof value.other === 'string' ? value.other : '',
      salesMode:
        businessType === 'other' && isBusinessTypeSalesMode(value.salesMode)
          ? value.salesMode
          : null,
      confirmed: value.confirmed === true,
    };
  } catch {
    return null;
  }
}

/** Turns on the right experience for a shop and loads its saved type. */
export function loadIndustry(shopId: string | null | undefined, force = false): void {
  if (!shopId) return;
  if (!force && snapshot.shopId === shopId && snapshot.loaded) return;
  if (!force && snapshot.shopId === shopId && inFlightFor === shopId) return;
  if (snapshot.shopId !== shopId) {
    const cached = readFromCache(shopId);
    emit({
      shopId,
      businessType: cached?.businessType ?? DEFAULT_BUSINESS_TYPE,
      other: cached?.other ?? '',
      salesMode: cached?.salesMode ?? null,
      confirmed: cached?.confirmed ?? false,
      loaded: false,
    });
  }
  if (inFlightFor === shopId) return;
  inFlightFor = shopId;
  void fetchShopBusinessType(shopId)
    .then((saved) => {
      if (!saved || snapshot.shopId !== shopId) return;
      const next: IndustrySnapshot = {
        shopId,
        businessType: saved.businessType,
        other: saved.other,
        salesMode: saved.salesMode,
        confirmed: saved.confirmed,
        loaded: true,
      };
      rememberInCache(next);
      emit(next);
    })
    .catch(() => {
      if (snapshot.shopId === shopId) {
        emit({ ...snapshot, loaded: true });
      }
    })
    .finally(() => {
      if (inFlightFor === shopId) inFlightFor = null;
    });
}

/** Keeps the app in sync right after the owner changes the business type. */
export function rememberSavedIndustry(
  shopId: string | null | undefined,
  businessType: BusinessTypeId,
  other: string,
  salesMode: BusinessTypeSalesMode | null = null
): void {
  if (!shopId) return;
  const next: IndustrySnapshot = {
    shopId,
    businessType,
    other,
    salesMode: businessType === 'other' ? salesMode : null,
    confirmed: true,
    loaded: true,
  };
  rememberInCache(next);
  emit(next);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useIndustry(shopId: string | null | undefined): {
  industry: IndustryExperience;
  businessType: BusinessTypeId;
  businessTypeOther: string;
  salesMode: BusinessTypeSalesMode | null;
  confirmed: boolean;
} {
  useEffect(() => {
    loadIndustry(shopId);
  }, [shopId]);
  const current = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot
  );
  const cached = current.shopId === shopId ? null : shopId ? readFromCache(shopId) : null;
  const businessType =
    current.shopId === shopId
      ? current.businessType
      : (cached?.businessType ?? DEFAULT_BUSINESS_TYPE);
  const salesMode =
    current.shopId === shopId
      ? current.salesMode
      : businessType === 'other'
        ? (cached?.salesMode ?? null)
        : null;
  return {
    industry: getIndustryExperience(businessType, salesMode),
    businessType,
    businessTypeOther: current.shopId === shopId ? current.other : '',
    salesMode,
    confirmed: current.shopId === shopId && current.confirmed,
  };
}
