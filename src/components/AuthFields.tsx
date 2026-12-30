import React, { useId, useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';

/** Any icon component that renders a decorative SVG (lucide icons, Google's G, …). */
type FieldIcon = React.ComponentType<{
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

const controlBase =
  'w-full rounded-xl border bg-[#0d1522]/80 text-[15px] text-[#f2f6fc] shadow-[inset_0_1px_2px_rgba(0,0,0,0.28)] placeholder:text-[#8494ab] transition-[border-color,box-shadow,background-color] duration-200 focus:outline-none focus:ring-4';

const controlTone =
  'border-white/[0.11] hover:border-white/[0.2] hover:bg-[#101a2a]/90 focus:border-[#8fb5e8] focus:bg-[#0f1928] focus:ring-[#8fb5e8]/15';

const controlInvalidTone =
  'border-rose-400/50 bg-rose-500/[0.06] focus:border-rose-400 focus:ring-rose-400/15';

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
          className="mb-2 block text-[12.5px] font-semibold tracking-[0.01em] text-[#d5dfed]"
        >
          {label}
        </label>
        {hint && (
          <p id={`${inputId}-hint`} className="mb-2 text-[11.5px] leading-relaxed text-[#8494ab]">
            {hint}
          </p>
        )}
        <div className="group relative">
          {Icon && (
            <Icon
              aria-hidden="true"
              className={`pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 transition-colors duration-200 ${
                error ? 'text-rose-400/80' : 'text-[#6d7f98] group-focus-within:text-[#a8c8f2]'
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
          <p id={`${inputId}-error`} className="mt-1.5 text-[11.5px] font-medium text-rose-300">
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
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#788aa3] transition-colors hover:bg-white/[0.07] hover:text-[#e6eefb] focus-visible:bg-white/[0.07]"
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
  /** Draws the box as a subtle tinted card (used for the terms agreement). */
  boxed?: boolean;
}

const checkBoxClass =
  'peer h-[18px] w-[18px] cursor-pointer appearance-none rounded-[0.35rem] border border-white/20 bg-[#0d1522] shadow-[inset_0_1px_1px_rgba(0,0,0,0.3)] transition-colors duration-150 checked:border-[#8fb5e8] checked:bg-[#8fb5e8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9cc2f5]';

const CheckMark: React.FC = () => (
  <Check
    aria-hidden="true"
    strokeWidth={3.2}
    className="pointer-events-none absolute h-3 w-3 text-[#0b1220] opacity-0 transition-opacity duration-150 peer-checked:opacity-100"
  />
);

const consentCardClass =
  'rounded-xl border border-white/[0.09] bg-white/[0.03] p-3 transition-colors hover:border-[#8fb5e8]/35 hover:bg-white/[0.05]';

/** Branded checkbox: a cool ice tick in a crisp square, tap-friendly on phones. */
export const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onChange,
  label,
  hint,
  boxed = false,
}) => (
  <label
    className={`group flex cursor-pointer items-start gap-2.5 ${boxed ? consentCardClass : ''}`}
  >
    <span className="relative mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center">
      <input
        type="checkbox"
        checked={checked}
        onChange={(evt) => onChange(evt.target.checked)}
        className={checkBoxClass}
      />
      <CheckMark />
    </span>
    <span className="min-w-0">
      <span className="block text-[12.5px] font-medium leading-snug text-[#b8c6d9]">{label}</span>
      {hint && (
        <span className="mt-0.5 block text-[11px] leading-relaxed text-[#8494ab]">{hint}</span>
      )}
    </span>
  </label>
);

interface ConsentRowProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  inputId: string;
  /** Accessible name for the box, in the reader's own language. */
  ariaLabel: string;
  /** Sentence plus the Terms/Privacy buttons that sit inside it. */
  children: React.ReactNode;
}

/**
 * The terms agreement line. It cannot be a <label>, because a label may not
 * contain other buttons: tapping "Terms" would also flip the consent box in
 * some browsers, and screen readers hear the checkbox as the whole sentence
 * plus two stray buttons. Instead the card toggles consent like a label would,
 * while links and the box keep their own behaviour.
 */
export const ConsentRow: React.FC<ConsentRowProps> = ({
  checked,
  onChange,
  inputId,
  ariaLabel,
  children,
}) => (
  <div
    className={`group cursor-pointer ${consentCardClass}`}
    onClick={(event) => {
      const target = event.target as HTMLElement;
      if (target.closest('button, a, input, label')) return;
      onChange(!checked);
    }}
  >
    <div className="flex items-start gap-2.5">
      <span className="relative mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          aria-label={ariaLabel}
          onChange={(evt) => onChange(evt.target.checked)}
          className={checkBoxClass}
        />
        <CheckMark />
      </span>
      <p className="min-w-0 text-[11.5px] leading-relaxed text-[#b8c6d9]">{children}</p>
    </div>
  </div>
);

interface NoticeProps {
  tone: 'info' | 'success' | 'error' | 'warning';
  children: React.ReactNode;
  role?: 'alert' | 'status';
}

const noticeTone: Record<NoticeProps['tone'], string> = {
  info: 'border-white/[0.1] bg-white/[0.04] text-[#d5dfed]',
  success: 'border-sky-400/25 bg-sky-400/[0.09] text-[#dcecff]',
  error: 'border-rose-400/30 bg-rose-500/[0.1] text-rose-100',
  warning: 'border-amber-400/30 bg-amber-400/[0.09] text-amber-100',
};

const noticeDot: Record<NoticeProps['tone'], string> = {
  info: 'bg-[#8fb5e8]',
  success: 'bg-sky-300',
  error: 'bg-rose-400',
  warning: 'bg-amber-300',
};

/** Inline message block used for errors and confirmations across the auth flow. */
export const Notice: React.FC<NoticeProps> = ({ tone, children, role }) => (
  <div
    role={role}
    className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12px] font-medium leading-relaxed shadow-[0_2px_10px_-6px_rgba(0,0,0,0.6)] ${noticeTone[tone]}`}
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
 * The one primary action per screen: brushed platinum gradient with deep navy
 * ink, a soft lift and a quiet sheen on hover — the clearest conversion point
 * on the dark surface.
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
    className="group relative flex min-h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[linear-gradient(180deg,#f7faff_0%,#e5edf8_55%,#d5e1f1_100%)] px-4 py-3 text-[14px] font-bold tracking-[0.005em] text-[#0c1524] shadow-[0_14px_30px_-16px_rgba(143,181,232,0.75),inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-white/40 transition-all duration-200 hover:-translate-y-px hover:bg-[linear-gradient(180deg,#ffffff_0%,#edf3fb_55%,#dfebf9_100%)] hover:shadow-[0_18px_36px_-14px_rgba(143,181,232,0.85),inset_0_1px_0_rgba(255,255,255,1)] active:translate-y-0 disabled:translate-y-0 disabled:bg-none disabled:bg-white/[0.06] disabled:text-[#8494ab] disabled:shadow-none disabled:ring-1 disabled:ring-white/[0.08]"
  >
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/70 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-disabled:opacity-0"
    />
    {busy && (
      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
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
        className="relative h-4 w-4 opacity-75 transition-transform duration-200 group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    ) : null}
  </button>
);

interface SecondaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: FieldIcon;
}

/** Quieter full-width action (Google, alternative sign-in, approved PIN reset). */
export const SecondaryButton: React.FC<SecondaryButtonProps> = ({
  icon: Icon,
  children,
  className = '',
  ...props
}) => (
  <button
    {...props}
    type={props.type ?? 'button'}
    className={`flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl border border-white/[0.14] bg-white/[0.04] px-3.5 text-[13.5px] font-semibold text-[#e6eefb] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-px hover:border-white/[0.24] hover:bg-white/[0.08] hover:text-white disabled:translate-y-0 disabled:opacity-50 ${className}`}
  >
    {Icon ? <Icon className="h-[18px] w-[18px] text-[#a9bcd6]" aria-hidden="true" /> : null}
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
    className={`mx-auto flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-[12.5px] font-semibold text-[#a8c8f2] transition-colors hover:bg-white/[0.05] hover:text-[#dcecff] disabled:opacity-50 ${className}`}
  >
    {children}
  </button>
);

/** Thin rule with a label, used between password sign-in and alternate methods. */
export const Divider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative py-1" role="separator" aria-label={String(children)}>
    <div aria-hidden="true" className="absolute inset-0 flex items-center">
      <div className="w-full border-t border-white/[0.09]" />
    </div>
    <div aria-hidden="true" className="relative flex justify-center">
      <span className="bg-[#111a28] px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6f8098]">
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
      className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#0a111c]/80 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)]"
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`min-h-[36px] rounded-lg px-3 text-[12.5px] font-semibold transition-all duration-200 ${
              active
                ? 'bg-white/[0.11] text-[#f4f7fc] shadow-[0_2px_8px_-3px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.12)] ring-1 ring-white/[0.1]'
                : 'text-[#8494ab] hover:text-[#dce6f5]'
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

const strengthTone = ['bg-white/10', 'bg-rose-400', 'bg-amber-400', 'bg-[#8fb5e8]', 'bg-[#c6defc]'];

/** Four quiet bars under the password field: weak red, strong cool ice. */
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
              step <= score ? strengthTone[score] : 'bg-white/10'
            }`}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[11px] font-medium text-[#8494ab]" role="status">
        {words[score]}
      </p>
    </div>
  );
};
