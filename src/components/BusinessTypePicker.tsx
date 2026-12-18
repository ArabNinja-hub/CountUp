import React from 'react';
import { BUSINESS_TYPE_IDS, type BusinessTypeId } from '../../shared/businessTypes';
import { businessTypeCopy } from '../i18n/businessTypeText';
import type { Language } from '../types';

interface BusinessTypePickerProps {
  language: Language;
  value: BusinessTypeId | '';
  other: string;
  onChange: (value: BusinessTypeId | '', other: string) => void;
  idPrefix: string;
  disabled?: boolean;
}

/**
 * Mobile-friendly list of business types. Each type is a large tap target and
 * a real radio input, so screen readers and tests can find it by its label.
 * Choosing "Other" shows a short text field.
 */
export const BusinessTypePicker: React.FC<BusinessTypePickerProps> = ({
  language,
  value,
  other,
  onChange,
  idPrefix,
  disabled = false,
}) => {
  const c = businessTypeCopy[language] ?? businessTypeCopy.en;

  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-2 block text-[12.5px] font-semibold tracking-[0.01em] text-slate-700">
        {c.question} *
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {BUSINESS_TYPE_IDS.map((id) => {
          const selected = value === id;
          return (
            <label
              key={id}
              className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                selected
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name={`${idPrefix}-business-type`}
                value={id}
                checked={selected}
                onChange={() => onChange(id, id === 'other' ? other : '')}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                  selected ? 'border-emerald-700' : 'border-slate-300 bg-white'
                }`}
              >
                {selected && <span className="h-2 w-2 rounded-full bg-emerald-700" />}
              </span>
              <span className="min-w-0">{c.types[id]}</span>
            </label>
          );
        })}
      </div>

      {value === 'other' && (
        <div className="mt-3">
          <label
            htmlFor={`${idPrefix}-business-type-other`}
            className="mb-1.5 block text-[12.5px] font-semibold text-slate-700"
          >
            {c.otherLabel} *
          </label>
          <input
            id={`${idPrefix}-business-type-other`}
            type="text"
            maxLength={80}
            autoComplete="off"
            placeholder={c.otherPlaceholder}
            value={other}
            onChange={(event) => onChange('other', event.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      )}
    </fieldset>
  );
};
