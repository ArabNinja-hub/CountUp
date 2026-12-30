import React, { useRef, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import type { AdminSignInOutcome } from '../auth/authService';
import { setAdminSignInCaptchaToken } from '../auth/adminCaptchaToken';
import { useShop } from '../context/ShopContext';
import { authCopy, menuCopy } from '../i18n/screenText';
import { getTurnstileSiteKey } from '../supabase/client';
import { TurnstileField } from './TurnstileField';
import { AuthShell } from './AuthShell';
import { Field, LinkButton, Notice, PasswordField, SubmitButton } from './AuthFields';

function signInError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  if (
    [
      'invalid_credentials',
      'auth/invalid-credential',
      'auth/wrong-password',
      'auth/user-not-found',
    ].includes(code)
  )
    return 'The account or password is incorrect. Use the authorized platform account.';
  if (code === 'permission_denied' || code === 'functions/permission-denied')
    return 'This account is not authorized for platform administration.';
  if (code === 'mfa_required')
    return 'Complete two-factor verification (6-digit authenticator code) to enter admin.';
  if (code === 'captcha_failed') return 'Complete the security check, then try again.';
  if (code === 'weak_password' || code === 'auth/weak-password')
    return 'Choose a stronger password.';
  if (code === 'validation_failed' || code === 'auth/invalid-email')
    return 'Enter a valid email address.';
  if (
    code === 'auth/network-request-failed' ||
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'functions/unavailable' ||
    code === 'functions/deadline-exceeded'
  )
    return 'Could not verify administrator access. Check your internet connection and try again.';
  return error instanceof Error ? error.message : 'Could not sign in. Please try again.';
}

interface AdminLoginPanelProps {
  onBack: () => void;
  onSignedIn: () => void;
  onOpenHelp: () => void;
}

export const AdminLoginPanel: React.FC<AdminLoginPanelProps> = ({
  onBack,
  onSignedIn,
  onOpenHelp,
}) => {
  const {
    loginAsAdmin,
    completeAdminMfa,
    resetEmailPassword,
    cancelEmailLogin,
    language,
    setLanguage,
  } = useShop();
  // Older hosts and test harnesses may not expose the language setter; the
  // panel must still render rather than crash on a missing optional control.
  const changeLanguage = typeof setLanguage === 'function' ? setLanguage : undefined;
  const m = menuCopy[language] ?? menuCopy.en;
  const c = authCopy[language] ?? authCopy.en;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaPrompt, setMfaPrompt] = useState<Exclude<
    AdminSignInOutcome,
    { status: 'authenticated' }
  > | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | undefined>(undefined);
  const [captchaReady, setCaptchaReady] = useState(() => !getTurnstileSiteKey());
  const [captchaReset, setCaptchaReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    if (!email.trim() || !password) {
      setError('Enter your authorized account email and password.');
      return;
    }
    if (!captchaReady) {
      setError(c.captchaFirst);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setAdminSignInCaptchaToken(captchaToken);
      const outcome = await loginAsAdmin(email.trim(), password);
      if (
        outcome &&
        (outcome.status === 'mfa_verify_required' || outcome.status === 'mfa_enroll_required')
      ) {
        setMfaPrompt(outcome);
        setTotpCode('');
        return;
      }
      onSignedIn();
    } catch (err: unknown) {
      setError(signInError(err));
      setCaptchaToken(undefined);
      setCaptchaReset((n) => n + 1);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleVerifyMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busyRef.current || !mfaPrompt) return;
    if (!/^\d{6}$/.test(totpCode.trim())) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      await completeAdminMfa(mfaPrompt.factorId, totpCode.trim());
      setMfaPrompt(null);
      onSignedIn();
    } catch (err: unknown) {
      setError(signInError(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const recover = async () => {
    if (busyRef.current) return;
    if (!email.trim()) {
      setError('Enter your account email first.');
      return;
    }
    if (!captchaReady) {
      setError(c.captchaFirst);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await resetEmailPassword(email.trim(), captchaToken);
      setCaptchaToken(undefined);
      setCaptchaReset((n) => n + 1);
      setMessage(
        'If that email is the authorized platform account, a password reset link will arrive shortly.'
      );
    } catch (err) {
      setError(signInError(err));
      setCaptchaToken(undefined);
      setCaptchaReset((n) => n + 1);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <AuthShell
      language={language}
      setLanguage={changeLanguage}
      isRegistering={false}
      onOpenHelp={onOpenHelp}
      formLabel={m.adminTitle}
    >
      <button
        type="button"
        onClick={() => {
          if (mfaPrompt) {
            setMfaPrompt(null);
            setTotpCode('');
            void cancelEmailLogin();
          }
          onBack();
        }}
        disabled={busy}
        className="mb-4 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-1.5 text-[13px] font-semibold text-[#9bb0cc] transition-colors hover:text-white disabled:opacity-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {m.backToShop}
      </button>

      <div className="mb-5">
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06] text-[#c4ddfa]">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#9cc2f5]">
          {m.adminPanelLabel}
        </p>
        <h1 className="auth-display text-[1.5rem] font-bold leading-tight tracking-tight text-white">
          {m.adminTitle}
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#a9bdd8]">
          {mfaPrompt ? m.adminTwoFaNote : m.adminSub}
        </p>
      </div>

      <div className="mb-3 space-y-2.5 empty:mb-0">
        {error && (
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        )}
        {message && (
          <Notice tone="success" role="status">
            {message}
          </Notice>
        )}
      </div>

      {mfaPrompt ? (
        <form onSubmit={(e) => void handleVerifyMfa(e)} className="mt-1 space-y-4">
          {mfaPrompt.status === 'mfa_enroll_required' && (
            <Notice tone="warning">
              <p className="font-bold">{m.twoFaSetupTitle}</p>
              <p className="mt-1 font-medium">
                <strong>1.</strong> Scan this QR code with Google Authenticator, Authy, or
                1Password. <strong>2.</strong> Type the 6-digit code your app shows into the box
                below. <strong>3.</strong> Press the continue button.
              </p>
              <p className="mt-1 font-medium">
                Scanning alone does not continue. You must press the button.
              </p>
              <p className="mt-1 font-medium">
                Keep this screen open. If you reload the page, scan the new code it shows.
              </p>
              {mfaPrompt.qrCode && (
                <div className="mt-2 flex justify-center rounded-lg bg-white p-3">
                  <img
                    src={mfaPrompt.qrCode}
                    alt="TOTP Authenticator QR Code"
                    className="h-40 w-40"
                  />
                </div>
              )}
              <p className="mt-1 break-all font-mono text-[11px] text-[#dcecff]">
                Manual setup key: <strong>{mfaPrompt.secret}</strong>
              </p>
            </Notice>
          )}

          <Field
            inputId="admin-totp-code"
            label={m.totpLabel}
            icon={Smartphone}
            numeric
            digits={6}
            mono
            align="center"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={totpCode}
            onChange={(event) => setTotpCode(event.target.value)}
            placeholder="000000"
            hint={totpCode.length !== 6 ? m.totpHint : undefined}
          />

          <SubmitButton busy={busy} icon={ShieldCheck} disabled={totpCode.length !== 6}>
            {busy ? m.verifyingAccess : m.verifyTotp}
          </SubmitButton>
        </form>
      ) : (
        <form onSubmit={(e) => void handleLogin(e)} className="mt-1 space-y-4">
          <Field
            inputId="admin-email"
            label={m.accountEmail}
            icon={Mail}
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <PasswordField
            inputId="admin-password"
            label={m.password}
            icon={Lock}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <TurnstileField
            theme="dark"
            resetSignal={captchaReset}
            securityCheck={c.securityCheck}
            protectedNote={c.protectedNote}
            onTokenChange={(token, ready) => {
              setCaptchaToken(token);
              setCaptchaReady(ready);
            }}
          />
          <SubmitButton busy={busy} icon={ShieldCheck} disabled={!captchaReady}>
            {busy ? m.verifyingAccess : m.openConsole}
          </SubmitButton>
          <div className="border-t border-white/[0.08] pt-2">
            <LinkButton
              onClick={() => void recover()}
              disabled={busy || !captchaReady}
              className="w-full"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {m.forgotPassword}
            </LinkButton>
          </div>
        </form>
      )}

      <p className="mt-4 rounded-xl border border-white/[0.09] bg-white/[0.03] p-3 text-xs leading-relaxed text-[#9bb0cc]">
        {m.adminFooterNote}
      </p>
    </AuthShell>
  );
};
