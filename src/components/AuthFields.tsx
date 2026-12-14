import React, { useId, useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';

/** Any icon component that renders a decorative SVG (lucide icons, Google's G, …). */
type FieldIcon = React.ComponentType<{
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

const controlBase =
  'w-full rounded-xl border bg-white text-[15px] text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04),inset_0_1px_1px_rgba(255,255,255,0.7)] placeholder:text-slate-400 transition-[border-color,box-shadow,background-color] duration-200 focus:outline-none focus:ring-4';

const controlTone =
  'border-slate-200 hover:border-emerald-300/80 hover:bg-white focus:border-emerald-600 focus:bg-white focus:ring-emerald-600/15';

const controlInvalidTone =
  'border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/15';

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
        <label
          htmlFor={inputId}
          className="mb-2 block text-[12.5px] font-semibold tracking-[0.01em] text-slate-700"
        >
          {label}
        </label>
        {hint && (
          <p id={`${inputId}-hint`} className="mb-2 text-[11.5px] leading-relaxed text-slate-500">
            {hint}
          </p>
        )}
        <div className="group relative">
          {Icon && (
            <Icon
              aria-hidden="true"
              className={`pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 transition-colors duration-200 ${
                error ? 'text-rose-400' : 'text-slate-400 group-focus-within:text-emerald-700'
              }`}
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
            className={`${controlBase} auth-control ${error ? controlInvalidTone : controlTone} min-h-[52px] py-3 ${
              Icon ? 'pl-11' : 'pl-3.5'
            } ${trailing ? 'pr-12' : 'pr-3.5'} ${align === 'center' ? 'text-center' : ''} ${
              mono ? 'font-mono text-[16px] tracking-[0.32em]' : ''
            } ${inputClassName}`}
          />
          {trailing && (
            <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>
          )}
        </div>
        {error && (
          <p id={`${inputId}-error`} className="mt-1.5 text-[11.5px] font-medium text-rose-700">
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
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-emerald-50/70 hover:text-emerald-800 focus-visible:bg-emerald-50/70"
        >
          {visible ? (
            <EyeOff className="h-[17px] w-[17px]" aria-hidden="true" />
          ) : (
            <Eye className="h-[17px] w-[17px]" aria-hidden="true" />
          )}
        </button>
      }
    />
  );
};

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  hint?: string;
  /** Draws the box as a white card (used for the terms agreement). */
  boxed?: boolean;
}

/** Branded checkbox: a green tick in a crisp square, tap-friendly on phones. */
export const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onChange,
  label,
  hint,
  boxed = false,
}) => (
  <label
    className={`group flex cursor-pointer items-start gap-2.5 ${
      boxed
        ? 'rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 transition-colors hover:border-emerald-200 hover:bg-emerald-50/40'
        : ''
    }`}
  >
    <span className="relative mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center">
      <input
        type="checkbox"
        checked={checked}
        onChange={(evt) => onChange(evt.target.checked)}
        className="peer h-[18px] w-[18px] cursor-pointer appearance-none rounded-[0.35rem] border border-slate-300 bg-white shadow-[inset_0_1px_1px_rgba(15,23,42,0.05)] transition-colors duration-150 checked:border-emerald-800 checked:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
      />
      <Check
        aria-hidden="true"
        strokeWidth={3.2}
        className="pointer-events-none absolute h-3 w-3 text-white opacity-0 transition-opacity duration-150 peer-checked:opacity-100"
      />
    </span>
    <span className="min-w-0">
      <span className="block text-[12.5px] font-medium leading-snug text-slate-700">{label}</span>
      {hint && (
        <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">{hint}</span>
      )}
    </span>
  </label>
);

interface NoticeProps {
  tone: 'info' | 'success' | 'error' | 'warning';
  children: React.ReactNode;
  role?: 'alert' | 'status';
}

const noticeTone: Record<NoticeProps['tone'], string> = {
  info: 'border-slate-200/80 bg-slate-50 text-slate-700',
  success: 'border-emerald-200 bg-emerald-50/80 text-emerald-950',
  error: 'border-rose-200 bg-rose-50/80 text-rose-800',
  warning: 'border-amber-200 bg-amber-50/80 text-amber-950',
};

const noticeDot: Record<NoticeProps['tone'], string> = {
  info: 'bg-slate-400',
  success: 'bg-emerald-600',
  error: 'bg-rose-500',
  warning: 'bg-amber-500',
};

/** Inline message block used for errors and confirmations across the auth flow. */
export const Notice: React.FC<NoticeProps> = ({ tone, children, role }) => (
  <div
    role={role}
    className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12px] font-medium leading-relaxed shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${noticeTone[tone]}`}
  >
    <span
      aria-hidden="true"
      className={`mt-[0.42rem] h-1.5 w-1.5 shrink-0 rounded-full ${noticeDot[tone]}`}
    />
    <div className="min-w-0">{children}</div>
  </div>
);

interface SubmitButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  busy?: boolean;
  icon?: FieldIcon;
}

/**
 * The one primary action per screen: deep emerald gradient, soft lift,
 * a light sweep on hover and a calm grey face while the form is not ready.
 */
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
    className="group relative flex min-h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[linear-gradient(180deg,#047857_0%,#065f46_52%,#064e3b_100%)] px-4 py-3 text-[14px] font-semibold tracking-[0.01em] text-white shadow-[0_12px_26px_-14px_rgba(4,120,87,0.95),inset_0_1px_0_rgba(255,255,255,0.22)] ring-1 ring-emerald-950/20 transition-all duration-200 hover:-translate-y-px hover:bg-[linear-gradient(180deg,#059669_0%,#047857_55%,#065f46_100%)] hover:shadow-[0_18px_32px_-16px_rgba(4,120,87,1),inset_0_1px_0_rgba(255,255,255,0.28)] active:translate-y-0 disabled:translate-y-0 disabled:bg-none disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none disabled:ring-1 disabled:ring-slate-200/80"
  >
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/12 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-disabled:opacity-0"
    />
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
    <span className="relative">{children}</span>
    {Icon && !busy ? (
      <Icon
        className="relative h-4 w-4 opacity-90 transition-transform duration-200 group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    ) : null}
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
    className={`flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[13.5px] font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-px hover:border-emerald-200 hover:bg-emerald-50/40 hover:text-emerald-950 hover:shadow-[0_10px_20px_-16px_rgba(6,78,59,0.65)] disabled:translate-y-0 disabled:opacity-50 ${className}`}
  >
    {Icon ? <Icon className="h-[18px] w-[18px] text-slate-500" aria-hidden="true" /> : null}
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
    className={`mx-auto flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-[12.5px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-50/70 hover:text-emerald-900 disabled:opacity-50 ${className}`}
  >
    {children}
  </button>
);

/** Thin rule with a label, used between password sign-in and alternate methods. */
export const Divider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative py-1" role="separator" aria-label={String(children)}>
    <div aria-hidden="true" className="absolute inset-0 flex items-center">
      <div className="w-full border-t border-slate-200/80" />
    </div>
    <div aria-hidden="true" className="relative flex justify-center">
      <span className="bg-white px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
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
      className="grid grid-cols-2 gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]"
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`min-h-[36px] rounded-full px-3 text-[12.5px] font-semibold transition-all duration-200 ${
              active
                ? 'bg-white text-emerald-950 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_8px_16px_-12px_rgba(6,78,59,0.55)] ring-1 ring-emerald-900/5'
                : 'text-slate-500 hover:text-emerald-900'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export interface StrengthLabels {
  weak: string;
  fair: string;
  good: string;
  strong: string;
}

/** 1 = weak … 4 = strong. Length carries most weight, because 12 is the rule. */
function passwordScore(password: string): number {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 0.5;
  if (/[^A-Za-z0-9]/.test(password)) score += 0.5;
  return Math.min(4, Math.max(1, Math.round(score)));
}

interface PasswordStrengthProps {
  password: string;
  labels: StrengthLabels;
}

const strengthTone = [
  'bg-slate-200',
  'bg-rose-400',
  'bg-amber-400',
  'bg-emerald-500',
  'bg-emerald-700',
];

/** Four quiet bars under the password field: weak red, strong deep green. */
export const PasswordStrength: React.FC<PasswordStrengthProps> = ({ password, labels }) => {
  const score = passwordScore(password);
  const words = ['', labels.weak, labels.fair, labels.good, labels.strong];
  return (
    <div className="mt-2.5">
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
              step <= score ? strengthTone[score] : 'bg-slate-200/80'
            }`}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[11px] font-medium text-slate-500" role="status">
        {words[score]}
      </p>
    </div>
  );
};
