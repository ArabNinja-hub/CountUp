import React, { useEffect, useState } from 'react';
import { Briefcase, X } from 'lucide-react';
import type { BusinessTypeId, BusinessTypeSalesMode } from '../../shared/businessTypes';
import { useShop } from '../context/ShopContext';
import { businessTypeCopy } from '../i18n/businessTypeText';
import { fetchShopBusinessType, saveShopBusinessType } from '../services/businessType';
import { rememberSavedIndustry } from '../services/industryStore';
import { BusinessTypePicker } from './BusinessTypePicker';
import { useToast } from './Toast';

/** Small dialog to view or change this shop's business type. Needs internet. */
export const BusinessTypeModal: React.FC<{ onClose: () => void; onSaved?: () => void }> = ({
  onClose,
  onSaved,
}) => {
  const { shop, language, isOnline } = useShop();
  const c = businessTypeCopy[language] ?? businessTypeCopy.en;
  const { notify } = useToast();
  const [type, setType] = useState<BusinessTypeId | ''>('');
  const [other, setOther] = useState('');
  const [salesMode, setSalesMode] = useState<BusinessTypeSalesMode | ''>('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!shop?.id || !isOnline) return;
    void fetchShopBusinessType(shop.id)
      .then((saved) => {
        if (!active || !saved) return;
        setType(saved.confirmed ? saved.businessType : '');
        setOther(saved.other);
        setSalesMode(saved.salesMode ?? '');
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [shop?.id, isOnline]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!type) {
      setError(c.chooseType);
      return;
    }
    if (type === 'other' && !other.trim()) {
      setError(c.otherRequired);
      return;
    }
    if (type === 'other' && !salesMode) {
      setError(c.salesModeRequired);
      return;
    }
    if (!isOnline) {
      setError(c.offline);
      return;
    }
    setSaving(true);
    try {
      const cleanOther = type === 'other' ? other.trim() : '';
      const cleanMode = type === 'other' ? (salesMode as BusinessTypeSalesMode) : null;
      await saveShopBusinessType(
        type,
        type === 'other' ? cleanOther : undefined,
        cleanMode ?? undefined
      );
      rememberSavedIndustry(shop?.id, type, cleanOther, cleanMode);
      notify(c.saved, { kind: 'info' });
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : c.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-xs sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="business-type-modal-title"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <Briefcase className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2
                id="business-type-modal-title"
                className="text-lg font-extrabold tracking-tight text-slate-900"
              >
                {c.changeTitle}
              </h2>
              <p className="text-xs text-slate-500">{c.changeHint}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={c.cancel}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-4">
          {!isOnline && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              {c.offline}
            </p>
          )}

          <BusinessTypePicker
            language={language}
            value={type}
            other={other}
            salesMode={salesMode}
            onChange={(nextType, nextOther, nextMode) => {
              setType(nextType);
              setOther(nextOther);
              setSalesMode(nextMode);
              setError('');
            }}
            idPrefix="settings"
            disabled={saving}
          />

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {c.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !isOnline}
              className="min-h-[44px] rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              {saving ? c.saving : c.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
