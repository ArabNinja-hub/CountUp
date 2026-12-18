import React, { useEffect, useState } from 'react';
import { useShop } from '../context/ShopContext';
import { businessTypeCopy } from '../i18n/businessTypeText';
import { fetchShopBusinessType } from '../services/businessType';
import { BusinessTypeModal } from './BusinessTypeModal';

const DISMISS_KEY = 'countup_business_type_prompt_dismissed';

/**
 * Small banner for shops created before business types existed. It asks the
 * owner to pick a type once and never blocks any screen.
 */
export const BusinessTypePrompt: React.FC = () => {
  const { shop, language, isOnline } = useShop();
  const c = businessTypeCopy[language] ?? businessTypeCopy.en;
  const [needsType, setNeedsType] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (!shop?.id || !isOnline || dismissed) {
      setNeedsType(false);
      return;
    }
    void fetchShopBusinessType(shop.id)
      .then((saved) => {
        if (active) setNeedsType(Boolean(saved && !saved.confirmed));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [shop?.id, isOnline, dismissed]);

  if (!needsType || dismissed) return null;

  return (
    <>
      <div className="border-b border-emerald-200 bg-emerald-50 px-3 py-2.5 text-emerald-950 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs leading-relaxed">
            <p className="font-bold">{c.homePromptTitle}</p>
            <p className="text-emerald-900/80">{c.homePromptBody}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="min-h-9 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-900"
            >
              {c.homePromptAction}
            </button>
            <button
              type="button"
              onClick={() => {
                setDismissed(true);
                try {
                  localStorage.setItem(DISMISS_KEY, '1');
                } catch {
                  // Storage can be blocked in private mode; dismissal is optional.
                }
              }}
              className="min-h-9 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              {c.notNow}
            </button>
          </div>
        </div>
      </div>
      {open && (
        <BusinessTypeModal
          onClose={() => setOpen(false)}
          onSaved={() => {
            setNeedsType(false);
          }}
        />
      )}
    </>
  );
};
