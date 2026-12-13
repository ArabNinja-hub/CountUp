import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** Any icon component that renders a decorative SVG (lucide icons, Google's G, …). */
type FieldIcon = React.ComponentType<{
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

const controlBase =
  'w-full rounded-xl border bg-white text-slate-900 shadow-[inset_0_1px_0_rgba(15,23,42,0.03)] placeholder:text-slate-400 transition-[border-color,box-shadow,background-color] focus:outline-none focus:ring-4';

const controlTone =
  'border-slate-200 hover:border-slate-300 focus:border-emerald-700 focus:ring-emerald-700/15';

const controlInvalidTone = 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15';

interface FieldProps {
  /** Visible label, programmatically linked to the control. */
  label: string;
  /** Matching "digits only" keyboard on phones; keeps the desktop type as text. */
  numeric?: boolean;
  /** Digits allowed in a numeric field (PINs and one-time codes). */
  digits?: number;
  /** Extra guidance under the label, above the control. */
  hint?: string;
  /** Message below the control; turns the control red when set. */
  error?: string;
  icon?: FieldIcon;
  trailing?: React.ReactNode;
  /** Text alignment inside the control; PIN and code boxes read better centred. */
  align?: 'left' | 'center';
  /** Monospaced digits with wide tracking, for PINs and one-time codes. */
  mono?: boolean;
  /** Extra classes for the <input> itself (e.g. uppercase code entry). */
  inputClassName?: string;
  inputId: string;
}

type NativeInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'className' | 'id'>;

/**
 * One labelled input with an optional leading icon and trailing control.
 * Keeps the whole auth flow on the same spacing, borders, focus ring and error tone.
 */
export const Field = React.forwardRef<HTMLInputElement, FieldProps & NativeInputProps>(
  function Field(
    {
      label,
      hint,
      error,
      icon: Icon,
      trailing,
      align = 'left',
      mono = false,
      numeric = false,
      digits = Infinity,
      inputClassName = '',
      inputId,
      type = 'text',
      onChange,
      ...inputProps
    },
    ref
  ) {
    const describedBy = [hint ? `${inputId}-hint` : '', error ? `${inputId}-error` : '']
      .filter(Boolean)
      .join(' ');

    return (
      <div>
        <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-semibold text-slate-800">
          {label}
        </label>
        {hint && (
          <p id={`${inputId}-hint`} className="mb-1.5 text-xs leading-relaxed text-slate-500">
            {hint}
          </p>
        )}
        <div className="relative">
          {Icon && (
            <Icon
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
          )}
          <input
            {...inputProps}
            ref={ref}
            id={inputId}
            type={type}
            inputMode={inputProps.inputMode ?? (numeric ? 'numeric' : undefined)}
            onChange={
              numeric
                ? (event) => {
                    // `maxLength` is only enforced on user typing, so trim here
                    // as well: browser autofill and tests can write longer values.
                    event.target.value = event.target.value.replace(/\D/g, '').slice(0, digits);
                    onChange?.(event);
                  }
                : onChange
            }
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy || undefined}
            className={`${controlBase} ${error ? controlInvalidTone : controlTone} min-h-[46px] py-2.5 text-[15px] ${
              Icon ? 'pl-10' : 'pl-3.5'
            } ${trailing ? 'pr-12' : 'pr-3.5'} ${align === 'center' ? 'text-center' : ''} ${
              mono ? 'font-mono tracking-[0.2em]' : ''
            } ${inputClassName}`}
          />
          {trailing && (
            <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>
          )}
        </div>
        {error && (
          <p id={`${inputId}-error`} className="mt-1.5 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}
      </div>
    );
  }
);

type PasswordFieldProps = FieldProps & NativeInputProps;

/** Password input with an accessible show/hide control that keeps focus put. */
export const PasswordField: React.FC<PasswordFieldProps> = (props) => {
  const [visible, setVisible] = useState(false);
  const fallbackId = useId();
  const inputId = props.inputId || fallbackId;

  return (
    <Field
      {...props}
      inputId={inputId}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((shown) => !shown)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      }
    />
  );
};

interface NoticeProps {
  tone: 'info' | 'success' | 'error' | 'warning';
  children: React.ReactNode;
  role?: 'alert' | 'status';
}

const noticeTone: Record<NoticeProps['tone'], string> = {
  info: 'border-slate-200 bg-slate-50 text-slate-700',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-950',
};

/** Inline message block used for errors and confirmations across the auth flow. */
export const Notice: React.FC<NoticeProps> = ({ tone, children, role }) => (
  <div
    role={role}
    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed ${noticeTone[tone]}`}
  >
    {children}
  </div>
);

interface SubmitButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  busy?: boolean;
  icon?: FieldIcon;
}

/** The one primary action per screen: deep emerald, full width, comfortable to tap. */
export const SubmitButton: React.FC<SubmitButtonProps> = ({
  busy = false,
  icon: Icon,
  children,
  disabled,
  ...props
}) => (
  <button
    {...props}
    type="submit"
    disabled={disabled || busy}
    aria-busy={busy || undefined}
    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-3 text-sm font-bold text-white shadow-[0_12px_24px_-14px_rgba(4,120,87,0.9)] transition-all hover:bg-emerald-950 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
  >
    {busy && (
      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    )}
    <span>{children}</span>
    {Icon && !busy ? <Icon className="h-4 w-4 opacity-80" aria-hidden="true" /> : null}
  </button>
);

interface SecondaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: FieldIcon;
}

/** Quieter full-width action (Google, alternative sign-in, forgot password). */
export const SecondaryButton: React.FC<SecondaryButtonProps> = ({
  icon: Icon,
  children,
  className = '',
  ...props
}) => (
  <button
    {...props}
    type={props.type ?? 'button'}
    className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 ${className}`}
  >
    {Icon ? <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" /> : null}
    <span>{children}</span>
  </button>
);

/** Text-only action such as "Forgot your password?" or "Use phone instead". */
export const LinkButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <button
    {...props}
    type="button"
    className={`mx-auto flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 hover:text-emerald-950 disabled:opacity-50 ${className}`}
  >
    {children}
  </button>
);

/** Thin rule with a label, used between password sign-in and alternate methods. */
export const Divider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative py-0.5" role="separator" aria-label={String(children)}>
    <div aria-hidden="true" className="absolute inset-0 flex items-center">
      <div className="w-full border-t border-slate-200" />
    </div>
    <div aria-hidden="true" className="relative flex justify-center">
      <span className="bg-white px-2.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
        {children}
      </span>
    </div>
  </div>
);

interface SegmentedToggleProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  ariaLabel: string;
}

/** Two-up segmented control — sign up / sign in, or email / SMS code. */
export function SegmentedToggle<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: SegmentedToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`min-h-[38px] rounded-lg px-3 text-[13px] font-bold transition-all ${
              active
                ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/70'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
