import type { BusinessTypeSalesMode } from '../../shared/businessTypes';

/**
 * The sales mode picked while the registration form is open. The form saves
 * the business type through saveShopBusinessType() without carrying every
 * picker field as a prop, so the picker keeps the current choice here.
 */
let pendingSalesMode: BusinessTypeSalesMode | null = null;

export function setPendingSalesMode(mode: BusinessTypeSalesMode | null): void {
  pendingSalesMode = mode;
}

export function getPendingSalesMode(): BusinessTypeSalesMode | null {
  return pendingSalesMode;
}
