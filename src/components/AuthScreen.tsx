import React, { useEffect, useState } from 'react';
import { useShop } from '../context/ShopContext';
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  BookOpen,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageSquareCode,
  Phone,
  ShieldCheck,
  Store,
  User,
  WifiOff,
} from 'lucide-react';
import { authCopy } from '../i18n/screenText';
import { REGISTER_ROTATING_MESSAGES, SIGN_IN_ROTATING_MESSAGES } from '../i18n/authMessages';
import { RotatingSupportingText } from './RotatingSupportingText';
import { emailAuthCopy } from '../i18n/emailAuthText';
import { businessTypeCopy } from '../i18n/businessTypeText';
import type { BusinessTypeId } from '../../shared/businessTypes';
import { BusinessTypePicker } from './BusinessTypePicker';
import { saveShopBusinessType } from '../services/businessType';
import {
  normalizePhoneFallback,
  hasOpenedPasswordRecoveryLink,
  type ShopUnlockStatus,
} from '../auth/authService';
import {
  EMAIL_LINK_EXPIRED_MESSAGE,
  clearEmailLinkParamsFromUrl,
  clearPendingEmailSignupLink,
  getOpenedEmailLinkLanding,
  hasPendingEmailSignupLink,
  markEmailSignupLinkPending,
} from '../auth/emailLinkLanding';
import type { PendingPinResetSummary } from '../../shared/edgeAuthDomain';
import { LegalPages } from './LegalPages';
import { AdminLoginPanel } from './AdminLoginPanel';
import { TurnstileField } from './TurnstileField';
import { AuthShell, AuthWordmark } from './AuthShell';
import {
  Checkbox,
  ConsentRow,
  Divider,
  Field,
  LinkButton,
  Notice,
  PasswordField,
  PasswordStrength,
  SecondaryButton,
  SegmentedToggle,
  SubmitButton,
} from './AuthFields';
import {
  applySessionScope,
  getRememberSession,
  setRememberSession,
} from '../supabase/sessionScope';

/** Google's four-colour "G" as inline SVG — crisp at any size, no extra request. */
const GoogleGlyph: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.86c2.26-2.09 3.56-5.17 3.56-8.87Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
    />
  </svg>
);

type CloudAuthStep =
  | 'email'
  | 'phone'
  | 'otp'
  | 'forgot_password'
  | 'new_password'
  | 'email_link_loading'
  | 'email_link_error'
  | 'oauth_loading'
  | 'oauth_error'
  | 'register_details'
  | 'unlock_pin'
  | 'recover_pin'
  | 'complete_approved_reset';

function formatLockoutDuration(ms: number): string {
  const secs = Math.ceil(ms / 1000);
  if (secs < 60) return `${secs} second${secs === 1 ? '' : 's'}`;
  const mins = Math.ceil(secs / 60);
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'}`;
  const hours = Math.ceil(mins / 60);
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

export const AuthScreen: React.FC<{ onOpenHelp: () => void; onAdminSignedIn: () => void }> = ({
  onOpenHelp,
  onAdminSignedIn,
}) => {
  const {
    shop,
    isScreenLocked,
    unlockLocalScreen,
    logout,
    t,
    language,
    setLanguage,
    isOnline,
    sendPhoneVerificationCode,
    verifyPhoneVerificationCode,
    sendEmailSignInCode,
    signInWithEmailCode,
    signInShopWithEmailPassword,
    registerShopEmailAccount,
    completeEmailSignupPassword,
    resumeEmailLinkSession,
    resumeOAuthReturnSession,
    sendShopResetEmail,
    saveNewShopPassword,
    signInWithGoogle,
    completeShopRegistration,
    unlockCloudShopWithPin,
    recoverCloudShopPin,
    completeApprovedCloudPinReset,
    cancelEmailLogin,
  } = useShop();

  const [isRegistering, setIsRegistering] = useState(true);
  const [openedEmailLink] = useState(() => getOpenedEmailLinkLanding());
  const [step, setStep] = useState<CloudAuthStep>(() => {
    if (openedEmailLink.kind === 'oauth') return 'oauth_loading';
    if (openedEmailLink.kind === 'oauth_error') return 'oauth_error';
    if (openedEmailLink.kind === 'error') return 'email_link_error';
    if (openedEmailLink.kind === 'recovery' || hasOpenedPasswordRecoveryLink()) {
      return 'new_password';
    }
    if (
      openedEmailLink.kind === 'signup' ||
      openedEmailLink.kind === 'email_link' ||
      hasPendingEmailSignupLink()
    ) {
      return 'email_link_loading';
    }
    return 'email';
  });
  const [pendingPinReset, setPendingPinReset] = useState<PendingPinResetSummary | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => getRememberSession());
  const [emailCodeChannel, setEmailCodeChannel] = useState<'email' | 'sms'>('email');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  // Sign-up only: the chosen password and full name stay in memory until the
  // email code is verified, then they are saved and cleared. Never stored and
  // never sent with the sign-up email request.
  const [signupPassword, setSignupPassword] = useState('');
  const [signupFullName, setSignupFullName] = useState('');
  const [pendingSignupStatus, setPendingSignupStatus] = useState<ShopUnlockStatus | null>(null);
  const [phone, setPhone] = useState('');
  const [verifiedPhoneE164, setVerifiedPhoneE164] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [shopName, setShopName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [businessType, setBusinessType] = useState<BusinessTypeId | ''>('');
  const [businessTypeOther, setBusinessTypeOther] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | undefined>(undefined);
  const [captchaReady, setCaptchaReady] = useState(true);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | 'security' | null>(null);
  const [showAdminSignIn, setShowAdminSignIn] = useState(false);

  const c = authCopy[language] ?? authCopy.en;
  const e = emailAuthCopy[language] ?? emailAuthCopy.en;

  // Route the first screen from the email link that opened the page. The URL
  // was read before Supabase consumed it, so the hash is already gone here.
  useEffect(() => {
    if (openedEmailLink.kind === 'oauth_error') {
      clearEmailLinkParamsFromUrl();
      setStep('oauth_error');
      return;
    }
    if (openedEmailLink.kind === 'oauth') {
      if (typeof resumeOAuthReturnSession !== 'function') {
        clearEmailLinkParamsFromUrl();
        setStep('oauth_error');
        return;
      }
      let cancelled = false;
      void (async () => {
        try {
          const resumed = await resumeOAuthReturnSession();
          clearEmailLinkParamsFromUrl();
          if (cancelled) return;
          if (!resumed) {
            setError(e.oauthErrorBody);
            setStep('oauth_error');
            return;
          }
          if (resumed.email) {
            setEmail(resumed.email);
            setVerifiedEmail(resumed.email);
          }
          applyUnlockStatus(resumed.status, e.msgEmailVerified, e.msgEmailVerifiedRegister);
        } catch (err) {
          clearEmailLinkParamsFromUrl();
          if (cancelled) return;
          setError(err instanceof Error ? err.message : e.oauthErrorBody);
          setStep('oauth_error');
        }
      })();
      return () => {
        cancelled = true;
      };
    }
    if (openedEmailLink.kind === 'recovery') {
      setStep('new_password');
      return;
    }
    if (openedEmailLink.kind === 'error') {
      setStep('email_link_error');
      return;
    }
    const fromSignupLink =
      openedEmailLink.kind === 'signup' || openedEmailLink.kind === 'email_link';
    const resumePending = openedEmailLink.kind === 'none' && hasPendingEmailSignupLink();
    if (!fromSignupLink && !resumePending) return;
    if (fromSignupLink) markEmailSignupLinkPending();
    if (typeof resumeEmailLinkSession !== 'function') return;
    let cancelled = false;
    void (async () => {
      try {
        const status = await resumeEmailLinkSession();
        if (cancelled) return;
        if (!status) {
          setStep('email_link_error');
          return;
        }
        applyUnlockStatus(status, e.msgEmailVerified, e.msgEmailVerifiedRegister);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : e.linkErrorBody);
        setStep('email_link_error');
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once for the link that opened this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------
  // MODE 1: OFFLINE SAME-DEVICE SCREEN LOCK
  // ---------------------------------------------------------------
  if (shop && isScreenLocked) {
    const handleLocalUnlock = async (e: React.FormEvent) => {
      e.preventDefault();
      setError('');
      if (!/^\d{4}$/.test(pin)) {
        setError(c.enterPin4);
        return;
      }
      setBusy(true);
      try {
        const res = await unlockLocalScreen(pin);
        if (!res.unlocked) {
          setPin('');
          if (res.lockedOut && res.remainingLockoutMs > 0) {
            setError(c.tooManyTries(formatLockoutDuration(res.remainingLockoutMs)));
          } else {
            setError(c.wrongPin);
          }
        }
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="auth-surface relative min-h-screen bg-[linear-gradient(180deg,#ecfdf5_0%,#ffffff_60%)] text-slate-900">
        {/* Soft green ambient light, matching the CountUp brand */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            background:
              'radial-gradient(40rem 30rem at 6% -8%, rgba(16,185,129,0.12), transparent 62%),' +
              'radial-gradient(36rem 28rem at 104% 108%, rgba(4,120,87,0.08), transparent 62%)',
          }}
        />

        <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col px-4 py-4 sm:px-5">
          <header className="flex items-center justify-between gap-3">
            <AuthWordmark />
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-100 bg-white px-3 text-[13px] font-semibold text-emerald-900 shadow-xs transition-colors hover:bg-emerald-50 hover:text-emerald-700"
            >
              <BookOpen className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>{c.help}</span>
            </button>
          </header>

          <main className="flex flex-1 flex-col justify-center py-8">
            <div className="auth-rise relative mx-auto w-full overflow-hidden rounded-3xl border border-emerald-100 bg-white p-5 shadow-[0_24px_60px_-32px_rgba(16,61,50,0.28)] sm:p-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(16,185,129,0.55),transparent)]"
              />
              <div className="mb-5 flex justify-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-700">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <h1 className="auth-display text-center text-[1.35rem] font-bold text-emerald-950">
                {c.unlockShop(shop.name)}
              </h1>
              <p className="mt-1 text-center font-mono text-xs text-slate-500">{shop.ownerPhone}</p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                  <Lock className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                  {c.lockedBadge}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  <WifiOff className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  {c.unlockOfflineNote}
                </span>
              </div>

              {error && (
                <div className="mt-4">
                  <Notice tone="error" role="alert">
                    {error}
                  </Notice>
                </div>
              )}

              <form onSubmit={(e) => void handleLocalUnlock(e)} className="mt-5 space-y-4">
                <Field
                  inputId="pin"
                  label={t.pin}
                  icon={Lock}
                  numeric
                  digits={4}
                  mono
                  align="center"
                  type="password"
                  autoComplete="current-password"
                  maxLength={4}
                  placeholder="4 digits"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  required
                />

                <SubmitButton busy={busy} icon={ArrowRight} disabled={pin.length !== 4}>
                  {busy ? c.unlocking : c.unlockBtn}
                </SubmitButton>

                <div className="border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => void logout()}
                    disabled={busy}
                    className="mx-auto flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-rose-700 transition-colors hover:bg-rose-50 hover:text-rose-800 disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{c.signOutShop}</span>
                  </button>
                </div>
              </form>
            </div>
          </main>

          <footer className="pb-2 text-center text-[11px] font-medium text-slate-500">
            {c.footer}
          </footer>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------
  // MODE 2: CLOUD SIGN-IN, REGISTRATION & ONE-TIME RECOVERY
  // ---------------------------------------------------------------
  if (showAdminSignIn) {
    return (
      <AdminLoginPanel
        onBack={() => {
          void cancelEmailLogin();
          setShowAdminSignIn(false);
        }}
        onSignedIn={() => {
          setShowAdminSignIn(false);
          onAdminSignedIn();
        }}
        onOpenHelp={onOpenHelp}
      />
    );
  }

  function applyUnlockStatus(
    status: ShopUnlockStatus,
    verifiedMessage: string,
    registerMessage: string
  ) {
    setPendingPinReset(status.pendingPinReset ?? null);
    if (!status.hasShop) {
      setIsRegistering(true);
      setStep('register_details');
      setInfoMessage(registerMessage);
      return;
    }
    setIsRegistering(false);
    if (status.pendingPinReset?.status === 'ready') {
      setStep('complete_approved_reset');
      setInfoMessage(c.msgApprovedReady);
    } else if (status.isLockedOut) {
      setStep('recover_pin');
      setInfoMessage(status.isRecoveryLockedOut ? c.msgBothLocked : c.msgPinLocked);
    } else {
      setStep('unlock_pin');
      setInfoMessage(verifiedMessage);
    }
  }

  const handleEmailSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError('');
    setInfoMessage('');
    if (!isOnline) {
      setError(c.needInternet);
      return;
    }
    if (isRegistering && !fullName.trim()) {
      setError(e.fullNameRequired);
      return;
    }
    if (!email.trim()) {
      setError(e.enterEmailFirst);
      return;
    }
    if (password.length < 12) {
      setError(e.passwordTooShort);
      return;
    }
    if (isRegistering && password !== confirmPassword) {
      setError(e.passwordsDontMatch);
      return;
    }
    if (isRegistering && !acceptedTerms) {
      setError(e.mustAcceptTerms);
      return;
    }
    if (!captchaReady) {
      setError(c.captchaFirst);
      return;
    }
    // Save the session where the shopkeeper asked for it, before sign-in writes it.
    setRememberSession(rememberMe);
    applySessionScope();
    setBusy(true);
    try {
      if (isRegistering) {
        setVerifiedEmail(email.trim().toLowerCase());
        const result = await registerShopEmailAccount(email, password, captchaToken);
        setEmailCodeChannel('email');
        if (result.needsEmailCode) {
          setSignupPassword(password);
          setSignupFullName(fullName.trim());
          setPendingSignupStatus(null);
          setStep('otp');
          setInfoMessage(e.codeSent(email.trim().toLowerCase()));
        } else {
          setSignupPassword('');
          setSignupFullName('');
          setStep('register_details');
          setInfoMessage(e.msgEmailVerifiedRegister);
        }
        setPassword('');
      } else {
        const status = await signInShopWithEmailPassword(email, password, captchaToken);
        setPassword('');
        applySessionScope();
        applyUnlockStatus(status, e.msgEmailVerified, e.msgEmailVerifiedRegister);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : c.registerFailed);
      setCaptchaReset((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmailCode = async () => {
    setError('');
    setInfoMessage('');
    if (!isOnline) {
      setError(c.needInternet);
      return;
    }
    if (!email.trim()) {
      setError(e.enterEmailFirst);
      return;
    }
    if (!captchaReady) {
      setError(c.captchaFirst);
      return;
    }
    setBusy(true);
    try {
      const { email: cleanEmail } = await sendEmailSignInCode(email, captchaToken);
      setSignupPassword('');
      setSignupFullName('');
      setPendingSignupStatus(null);
      setVerifiedEmail(cleanEmail);
      setEmailCodeChannel('email');
      setOtpCode('');
      setStep('otp');
      setInfoMessage(e.codeSent(cleanEmail));
    } catch (err) {
      setError(err instanceof Error ? err.message : c.smsFailed);
      setCaptchaReset((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError('');
    setInfoMessage('');
    if (!isOnline) {
      setError(c.needInternet);
      return;
    }
    if (!email.trim()) {
      setError(e.enterEmailFirst);
      return;
    }
    if (!captchaReady) {
      setError(c.captchaFirst);
      return;
    }
    setBusy(true);
    try {
      await sendShopResetEmail(email, captchaToken);
      setInfoMessage(e.resetSent);
    } catch (err) {
      setError(err instanceof Error ? err.message : e.resetSent);
      setCaptchaReset((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNewPassword = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError('');
    setInfoMessage('');
    if (password.length < 12) {
      setError(e.passwordTooShort);
      return;
    }
    if (password !== confirmPin) {
      setError(e.newPasswordsDontMatch);
      return;
    }
    setBusy(true);
    try {
      const status = await saveNewShopPassword(password);
      setPassword('');
      setConfirmPin('');
      applyUnlockStatus(status, e.newPasswordSaved, e.msgEmailVerifiedRegister);
    } catch (err) {
      if (
        err instanceof Error &&
        ((err as { code?: string }).code === 'email_link_expired' ||
          (err as { code?: string }).code === 'otp_expired')
      ) {
        setError(err.message || EMAIL_LINK_EXPIRED_MESSAGE);
        setStep('email_link_error');
      } else {
        setError(err instanceof Error ? err.message : e.passwordTooShort);
      }
    } finally {
      setBusy(false);
    }
  };

  const resetToEmailStep = () => {
    clearPendingEmailSignupLink();
    setStep('email');
    setOtpCode('');
    setPassword('');
    setSignupPassword('');
    setSignupFullName('');
    setPendingSignupStatus(null);
    setPin('');
    setConfirmPin('');
    setRecoveryCode('');
    setError('');
    setInfoMessage('');
    setCaptchaReset((n) => n + 1);
  };

  const resetToPhoneStep = () => {
    clearPendingEmailSignupLink();
    setStep('phone');
    setOtpCode('');
    setSignupPassword('');
    setSignupFullName('');
    setPendingSignupStatus(null);
    setPin('');
    setConfirmPin('');
    setRecoveryCode('');
    setError('');
    setInfoMessage('');
    setCaptchaReset((n) => n + 1);
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    if (!isOnline) {
      setError(c.needInternet);
      return;
    }
    if (!captchaReady) {
      setError(c.captchaFirst);
      return;
    }
    setBusy(true);
    try {
      const { phoneE164 } = await sendPhoneVerificationCode(phone, captchaToken);
      setVerifiedPhoneE164(phoneE164);
      setStep('otp');
      setInfoMessage(c.codeSent(phoneE164));
    } catch (err) {
      setError(err instanceof Error ? err.message : c.smsFailed);
      setCaptchaReset((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError('');
    setInfoMessage('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError(c.enterOtp6);
      return;
    }
    setBusy(true);
    try {
      let status: ShopUnlockStatus;
      if (emailCodeChannel === 'sms') {
        status = await verifyPhoneVerificationCode(verifiedPhoneE164 || phone, otpCode.trim());
      } else if (signupPassword) {
        // Sign-up path: verify the code once and open the session, then save
        // the chosen password before the shop details step. If saving fails,
        // keep the verified status and the password so the owner can retry.
        status =
          pendingSignupStatus ??
          (await signInWithEmailCode(verifiedEmail || email, otpCode.trim()));
        try {
          await completeEmailSignupPassword(signupPassword, signupFullName || undefined);
        } catch (saveErr) {
          setPendingSignupStatus(status);
          throw saveErr;
        }
        setSignupPassword('');
        setSignupFullName('');
        setPendingSignupStatus(null);
      } else {
        status = await signInWithEmailCode(verifiedEmail || email, otpCode.trim());
      }
      setOtpCode('');
      applyUnlockStatus(
        status,
        emailCodeChannel === 'sms' ? c.msgPhoneVerified : e.msgEmailVerified,
        emailCodeChannel === 'sms' ? c.msgPhoneVerifiedRegister : e.msgEmailVerifiedRegister
      );
    } catch (err) {
      const code = err instanceof Error ? (err as { code?: string }).code : '';
      if (code === 'weak_password') {
        setError(e.signupPasswordWeak);
      } else if (code === 'session_expired') {
        setError(e.signupPasswordSessionExpired);
      } else if (code === 'password_save_failed') {
        setError(e.signupPasswordSaveFailed);
      } else {
        setError(err instanceof Error ? err.message : c.invalidCode);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const bc = businessTypeCopy[language] ?? businessTypeCopy.en;
    if (!shopName.trim()) {
      setError(c.enterShopName);
      return;
    }
    if (!businessType) {
      setError(bc.chooseType);
      return;
    }
    const cleanBusinessOther = businessTypeOther.trim();
    if (businessType === 'other' && !cleanBusinessOther) {
      setError(bc.otherRequired);
      return;
    }
    let normalizedContact: string;
    try {
      normalizedContact = normalizePhoneFallback(contactPhone);
    } catch {
      setError('Enter a valid Zambian contact number, for example 0977123456.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError(c.pinFourNumbers);
      return;
    }
    if (pin !== confirmPin) {
      setError(c.pinsDontMatch);
      return;
    }
    setBusy(true);
    try {
      await completeShopRegistration(shopName.trim(), pin, normalizedContact);
      clearPendingEmailSignupLink();
      try {
        await saveShopBusinessType(
          businessType,
          businessType === 'other' ? cleanBusinessOther : undefined
        );
      } catch {
        // The shop is already created. The owner can pick the type from the banner.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : c.registerFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{4}$/.test(pin)) {
      setError(c.enterPin4);
      return;
    }
    setBusy(true);
    try {
      await unlockCloudShopWithPin(pin);
    } catch (err) {
      setPin('');
      setError(err instanceof Error ? err.message : c.wrongPinRetry);
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!recoveryCode.trim()) {
      setError(c.enterRecovery);
      return;
    }
    if (!/^\d{4}$/.test(newPinValue(pin))) {
      setError(c.pinFourNumbers);
      return;
    }
    if (pin !== confirmPin) {
      setError(c.newPinsDontMatch);
      return;
    }
    setBusy(true);
    try {
      await recoverCloudShopPin(recoveryCode, pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : c.recoveryFailed);
    } finally {
      setBusy(false);
    }
  };

  function newPinValue(val: string): string {
    return val.trim();
  }

  const handleCompleteApprovedReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{4}$/.test(newPinValue(pin))) {
      setError(c.pinFourNumbers);
      return;
    }
    if (pin !== confirmPin) {
      setError(c.newPinsDontMatch);
      return;
    }
    setBusy(true);
    try {
      await completeApprovedCloudPinReset(pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : c.resetFailed);
    } finally {
      setBusy(false);
    }
  };

  const titleForStep: Record<CloudAuthStep, string> = {
    email: isRegistering ? c.titleCreate : c.titleSignIn,
    phone: isRegistering ? c.titleCreate : c.titleSignIn,
    otp: emailCodeChannel === 'email' ? e.titleVerifyEmail : c.titleOtp,
    forgot_password: e.titleForgot,
    new_password: e.titleNewPassword,
    email_link_loading: e.linkLoadingTitle,
    email_link_error: e.linkErrorTitle,
    oauth_loading: e.oauthLoadingTitle,
    oauth_error: e.oauthErrorTitle,
    register_details: c.titleRegister,
    unlock_pin: c.titleUnlock,
    recover_pin: c.titleRecover,
    complete_approved_reset: c.titleRecover,
  };

  const subtitleForStep: Record<CloudAuthStep, string> = {
    email: isRegistering ? e.subCreateEmail : e.subSignInEmail,
    phone: isRegistering ? c.subCreate : c.subSignIn,
    otp: emailCodeChannel === 'email' ? e.subVerifyEmail : c.subOtp,
    forgot_password: e.subForgot,
    new_password: e.subNewPassword,
    email_link_loading: e.linkLoadingBody,
    email_link_error: e.linkErrorBody,
    oauth_loading: e.oauthLoadingBody,
    oauth_error: e.oauthErrorBody,
    register_details: c.subRegister,
    unlock_pin: c.subUnlock,
    recover_pin: c.subRecover,
    complete_approved_reset: c.subRecover,
  };

  const atEntry = step === 'email' || step === 'phone';

  // Small badge beside the title so each step reads at a glance on a phone.
  const StepIcon =
    step === 'phone'
      ? Phone
      : step === 'otp'
        ? MessageSquareCode
        : step === 'register_details'
          ? Store
          : step === 'unlock_pin'
            ? Lock
            : step === 'recover_pin'
              ? ShieldCheck
              : step === 'email'
                ? isRegistering
                  ? User
                  : AtSign
                : KeyRound;

  return (
    <>
      <AuthShell
        language={language}
        setLanguage={setLanguage}
        isRegistering={isRegistering}
        isOnline={isOnline}
        onOpenHelp={onOpenHelp}
        onOpenAdmin={() => setShowAdminSignIn(true)}
        onOpenPrivacy={() => setLegalDoc('privacy')}
        onOpenTerms={() => setLegalDoc('terms')}
        onOpenSecurity={() => setLegalDoc('security')}
        formLabel={titleForStep[step]}
      >
        {/* SIGN UP / SIGN IN SWITCH */}
        {atEntry && (
          <div className="mb-5">
            <SegmentedToggle
              value={isRegistering ? 'register' : 'login'}
              ariaLabel={`${c.newShop} / ${c.login}`}
              onChange={(next) => {
                const registering = next === 'register';
                if (registering === isRegistering) return;
                setIsRegistering(registering);
                setError('');
                setInfoMessage('');
                setFullName('');
                setPassword('');
                setConfirmPassword('');
                setOtpCode('');
                if (!registering) setAcceptedTerms(false);
                setCaptchaReset((n) => n + 1);
              }}
              options={[
                { value: 'register', label: c.newShop },
                { value: 'login', label: c.login },
              ]}
            />
          </div>
        )}

        {/* BACK TO THE FIRST STEP OF A LATER SCREEN */}
        {!atEntry && (
          <button
            type="button"
            onClick={emailCodeChannel === 'sms' ? resetToPhoneStep : resetToEmailStep}
            disabled={busy}
            className="mb-4 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-1.5 text-[13px] font-semibold text-slate-600 transition-colors hover:text-emerald-800 disabled:opacity-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {emailCodeChannel === 'sms'
                ? c.changePhone(verifiedPhoneE164 || phone)
                : e.backToEmail}
            </span>
          </button>
        )}

        {/* HEADING + STATIC SUPPORT + ROTATING VALUE LINE */}
        <div className={atEntry ? 'mb-6' : 'mb-5'}>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-700">
              <StepIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="auth-display text-[1.5rem] font-bold leading-[1.12] text-emerald-950 sm:text-[1.85rem]">
              {titleForStep[step]}
            </h1>
          </div>
          <p className="mt-3 text-[13px] leading-[1.55] text-slate-600">{subtitleForStep[step]}</p>
          {atEntry && (
            <div className="mt-2 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-8 w-px shrink-0 bg-gradient-to-b from-emerald-600/75 via-emerald-500/30 to-transparent"
              />
              <RotatingSupportingText
                messages={isRegistering ? REGISTER_ROTATING_MESSAGES : SIGN_IN_ROTATING_MESSAGES}
                className="flex-1 text-[12.5px] font-medium leading-[1.35] text-emerald-800/75 sm:text-[13px]"
              />
            </div>
          )}
        </div>

        {/* INLINE MESSAGES */}
        <div className="mb-3 space-y-2.5 empty:mb-0">
          {infoMessage && (
            <Notice tone="success" role="status">
              {infoMessage}
            </Notice>
          )}
          {error && (
            <Notice tone="error" role="alert">
              {error}
            </Notice>
          )}
        </div>

        {/* STEP 1: FULL NAME (REGISTER), EMAIL + PASSWORD + TURNSTILE */}
        {step === 'email' && (
          <form onSubmit={(ev) => void handleEmailSubmit(ev)} className="mt-1 space-y-4">
            {isRegistering && (
              <Field
                inputId="auth-full-name"
                label={e.fullNameLabel}
                icon={User}
                type="text"
                autoComplete="name"
                placeholder="e.g. Chanda Bwalya"
                value={fullName}
                onChange={(evt) => setFullName(evt.target.value)}
                required
              />
            )}

            <Field
              inputId="auth-email"
              label={e.emailLabel}
              icon={AtSign}
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="name@gmail.com"
              value={email}
              onChange={(evt) => setEmail(evt.target.value)}
              required
            />

            <div>
              <PasswordField
                inputId="auth-password"
                label={e.passwordLabel}
                icon={Lock}
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                minLength={12}
                placeholder="••••••••"
                hint={isRegistering ? undefined : e.passwordHint}
                value={password}
                onChange={(evt) => setPassword(evt.target.value)}
                required
              />
              {isRegistering && password.length > 0 && (
                <PasswordStrength
                  password={password}
                  labels={{
                    weak: e.strengthWeak,
                    fair: e.strengthFair,
                    good: e.strengthGood,
                    strong: e.strengthStrong,
                  }}
                />
              )}
            </div>

            {!isRegistering && (
              <div className="-mt-1 flex flex-wrap items-center justify-between gap-2">
                <Checkbox
                  checked={rememberMe}
                  onChange={(next) => {
                    setRememberMe(next);
                    setRememberSession(next);
                    applySessionScope();
                  }}
                  label={e.rememberLabel}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    setInfoMessage('');
                    setStep('forgot_password');
                  }}
                  className="min-h-[32px] rounded-lg px-1.5 text-[12px] font-semibold text-emerald-700 underline-offset-4 transition-colors hover:text-emerald-900 hover:underline disabled:opacity-50"
                >
                  {e.forgotPassword}
                </button>
              </div>
            )}

            {isRegistering && (
              <PasswordField
                inputId="auth-confirm-password"
                label={e.confirmPasswordLabel}
                icon={Lock}
                autoComplete="new-password"
                minLength={12}
                placeholder="••••••••"
                error={
                  confirmPassword.length > 0 && confirmPassword !== password
                    ? e.passwordsDontMatch
                    : undefined
                }
                value={confirmPassword}
                onChange={(evt) => setConfirmPassword(evt.target.value)}
                required
              />
            )}

            {isRegistering && (
              <ConsentRow
                checked={acceptedTerms}
                onChange={setAcceptedTerms}
                inputId="auth-accept-terms"
                ariaLabel={`${e.termsPrefix} ${c.terms} ${e.termsAnd} ${c.privacy}`}
              >
                {e.termsPrefix}{' '}
                <button
                  type="button"
                  aria-label="Read the terms of service"
                  onClick={(evt) => {
                    evt.preventDefault();
                    setLegalDoc('terms');
                  }}
                  className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                >
                  {c.terms}
                </button>{' '}
                {e.termsAnd}{' '}
                <button
                  type="button"
                  aria-label="Read the privacy policy"
                  onClick={(evt) => {
                    evt.preventDefault();
                    setLegalDoc('privacy');
                  }}
                  className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                >
                  {c.privacy}
                </button>
              </ConsentRow>
            )}

            <TurnstileField
              resetSignal={captchaReset}
              securityCheck={c.securityCheck}
              protectedNote={e.protectedEmail}
              onTokenChange={(token, ready) => {
                setCaptchaToken(token);
                setCaptchaReady(ready);
              }}
            />

            <SubmitButton
              busy={busy}
              icon={ArrowRight}
              disabled={
                !captchaReady ||
                password.length < 12 ||
                (isRegistering &&
                  (!fullName.trim() || confirmPassword.length < 12 || !acceptedTerms))
              }
            >
              {busy
                ? isRegistering
                  ? e.creatingAccount
                  : e.signingIn
                : isRegistering
                  ? e.ctaCreateAccount
                  : e.ctaSignIn}
            </SubmitButton>

            <Divider>{e.orDivider}</Divider>

            <SecondaryButton
              onClick={() => void signInWithGoogle()}
              disabled={busy}
              icon={GoogleGlyph}
            >
              {e.googleBtn}
            </SecondaryButton>

            <div className="flex flex-col items-center gap-0.5 border-t border-slate-100 pt-3">
              <LinkButton
                onClick={() => void handleSendEmailCode()}
                disabled={busy}
                className="w-full"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {e.sendCodeInstead}
              </LinkButton>
              <LinkButton
                onClick={() => {
                  setError('');
                  setInfoMessage('');
                  setEmailCodeChannel('sms');
                  setStep('phone');
                }}
                disabled={busy}
                className="w-full text-slate-500 hover:text-emerald-800"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {e.usePhoneInstead}
              </LinkButton>
            </div>

            <p className="border-t border-slate-100 pt-3 text-center text-[12px] text-slate-500">
              {isRegistering ? e.alreadyHaveAccount : e.newToCountUp}{' '}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const registering = !isRegistering;
                  setIsRegistering(registering);
                  setError('');
                  setInfoMessage('');
                  setFullName('');
                  setPassword('');
                  setConfirmPassword('');
                  setOtpCode('');
                  if (!registering) setAcceptedTerms(false);
                  setCaptchaReset((n) => n + 1);
                }}
                className="min-h-[30px] rounded-md px-1 font-semibold text-emerald-700 underline-offset-4 transition-colors hover:text-emerald-900 hover:underline disabled:opacity-50"
              >
                {isRegistering ? e.signInLink : e.createAccountLink}
              </button>
            </p>
          </form>
        )}

        {/* FORGOT PASSWORD: SEND A RESET LINK BY EMAIL */}
        {step === 'forgot_password' && (
          <form onSubmit={(ev) => void handleForgotPassword(ev)} className="mt-1 space-y-4">
            <Field
              inputId="reset-email"
              label={e.emailLabel}
              icon={AtSign}
              type="email"
              autoComplete="email"
              placeholder="name@gmail.com"
              value={email}
              onChange={(evt) => setEmail(evt.target.value)}
              required
            />

            <TurnstileField
              resetSignal={captchaReset}
              securityCheck={c.securityCheck}
              protectedNote={e.protectedEmail}
              onTokenChange={(token, ready) => {
                setCaptchaToken(token);
                setCaptchaReady(ready);
              }}
            />

            <SubmitButton busy={busy} icon={ArrowRight} disabled={!captchaReady}>
              {busy ? e.sendingResetLink : e.sendResetLink}
            </SubmitButton>
          </form>
        )}

        {/* WAITING FOR AN EMAIL LINK TO SETTLE INTO A SESSION */}
        {step === 'email_link_loading' && (
          <div
            role="status"
            className="mt-1 flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-[12.5px] font-medium leading-relaxed text-emerald-950"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent"
            />
            <span>{e.linkLoadingBody}</span>
          </div>
        )}

        {/* WAITING FOR A GOOGLE RETURN TO SETTLE INTO A SESSION */}
        {step === 'oauth_loading' && (
          <div
            role="status"
            className="mt-1 flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-[12.5px] font-medium leading-relaxed text-emerald-950"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent"
            />
            <span>{e.oauthLoadingBody}</span>
          </div>
        )}

        {/* GOOGLE RETURN FAILED OR TIMED OUT */}
        {step === 'oauth_error' && (
          <div className="mt-1 space-y-4">
            {!error && (
              <Notice tone="error" role="alert">
                {e.oauthErrorBody}
              </Notice>
            )}
            <SecondaryButton
              onClick={() => {
                setError('');
                void signInWithGoogle();
              }}
              icon={GoogleGlyph}
            >
              {e.googleBtn}
            </SecondaryButton>
            <LinkButton
              onClick={() => {
                setError('');
                setInfoMessage('');
                setStep('email');
              }}
              className="w-full"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              {e.backToEmail}
            </LinkButton>
          </div>
        )}

        {/* EXPIRED OR ALREADY-USED EMAIL LINK */}
        {step === 'email_link_error' && (
          <div className="mt-1 space-y-4">
            {!error && (
              <Notice tone="error" role="alert">
                {e.linkErrorBody}
              </Notice>
            )}
            <SecondaryButton
              onClick={() => {
                setError('');
                setInfoMessage('');
                setStep('forgot_password');
              }}
            >
              {e.getNewLink}
            </SecondaryButton>
          </div>
        )}

        {/* NEW PASSWORD AFTER OPENING THE RESET LINK */}
        {step === 'new_password' && (
          <form onSubmit={(ev) => void handleSaveNewPassword(ev)} className="mt-1 space-y-4">
            <PasswordField
              inputId="new-password"
              label={e.titleNewPassword}
              icon={Lock}
              autoComplete="new-password"
              minLength={12}
              placeholder="••••••••"
              hint={e.passwordHint}
              value={password}
              onChange={(evt) => setPassword(evt.target.value)}
              required
            />

            <PasswordField
              inputId="repeat-new-password"
              label={e.confirmPasswordLabelAgain}
              icon={Lock}
              autoComplete="new-password"
              minLength={12}
              placeholder="••••••••"
              error={
                confirmPin.length > 0 && confirmPin !== password
                  ? e.newPasswordsDontMatch
                  : undefined
              }
              value={confirmPin}
              onChange={(evt) => setConfirmPin(evt.target.value)}
              required
            />

            <SubmitButton
              busy={busy}
              icon={ArrowRight}
              disabled={password.length < 12 || confirmPin.length < 12 || password !== confirmPin}
            >
              {busy ? e.savingPassword : e.savePassword}
            </SubmitButton>
          </form>
        )}

        {/* STEP 1B: PHONE FALLBACK CODES */}
        {step === 'phone' && (
          <form onSubmit={(ev) => void handleRequestOtp(ev)} className="mt-1 space-y-4">
            <Field
              inputId="auth-phone"
              label={t.phoneNumber}
              icon={Phone}
              type="tel"
              autoComplete="tel"
              placeholder="0977 123 456"
              value={phone}
              onChange={(evt) => setPhone(evt.target.value)}
              required
            />

            <TurnstileField
              resetSignal={captchaReset}
              securityCheck={c.securityCheck}
              protectedNote={c.protectedNote}
              onTokenChange={(token, ready) => {
                setCaptchaToken(token);
                setCaptchaReady(ready);
              }}
            />

            <SubmitButton busy={busy} icon={ArrowRight} disabled={!captchaReady}>
              {busy ? c.sendingCode : c.sendCode}
            </SubmitButton>

            <div className="border-t border-slate-100 pt-3">
              <LinkButton
                onClick={() => {
                  setError('');
                  setInfoMessage('');
                  setStep('email');
                }}
                disabled={busy}
                className="w-full text-slate-500 hover:text-emerald-800"
              >
                <AtSign className="h-3.5 w-3.5" aria-hidden="true" />
                {e.useEmailInstead}
              </LinkButton>
            </div>
          </form>
        )}

        {/* STEP 2: 6-DIGIT EMAIL OR SMS OTP */}
        {step === 'otp' && (
          <form onSubmit={(ev) => void handleVerifyOtp(ev)} className="mt-1 space-y-4">
            <Field
              inputId="auth-otp"
              label={emailCodeChannel === 'sms' ? c.otpLabel : e.otpEmailLabel}
              icon={MessageSquareCode}
              numeric
              digits={6}
              mono
              align="center"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              value={otpCode}
              onChange={(evt) => setOtpCode(evt.target.value)}
              required
            />

            <SubmitButton busy={busy} icon={ArrowRight} disabled={otpCode.length !== 6}>
              {busy ? c.verifying : c.verifyCode}
            </SubmitButton>
          </form>
        )}

        {/* STEP 3A: UNLOCK EXISTING SHOP ON NEW DEVICE WITH PIN */}
        {step === 'unlock_pin' && (
          <form onSubmit={(ev) => void handleUnlockPin(ev)} className="mt-1 space-y-4">
            <Field
              inputId="unlock-pin"
              label={t.pin}
              icon={Lock}
              numeric
              digits={4}
              mono
              align="center"
              type="password"
              maxLength={4}
              autoComplete="off"
              placeholder="4 digits"
              value={pin}
              onChange={(evt) => setPin(evt.target.value)}
              required
            />

            <SubmitButton busy={busy} icon={ArrowRight} disabled={pin.length !== 4}>
              {busy ? c.unlocking : c.openShop}
            </SubmitButton>

            <div className="border-t border-slate-100 pt-3">
              <LinkButton
                disabled={busy}
                onClick={() => {
                  setPin('');
                  setConfirmPin('');
                  setError('');
                  setStep('recover_pin');
                }}
                className="w-full"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                {c.forgotPinLink}
              </LinkButton>
            </div>
          </form>
        )}

        {/* STEP 3B: COMPLETE NEW SHOP REGISTRATION */}
        {step === 'register_details' && (
          <form onSubmit={(ev) => void handleCompleteRegistration(ev)} className="mt-1 space-y-4">
            <Field
              inputId="register-shop-name"
              label={t.shopName}
              icon={Store}
              type="text"
              autoComplete="organization"
              placeholder="e.g., Bwalya's Grocery"
              value={shopName}
              onChange={(evt) => setShopName(evt.target.value)}
              required
            />

            <BusinessTypePicker
              language={language}
              value={businessType}
              other={businessTypeOther}
              onChange={(nextType, nextOther) => {
                setBusinessType(nextType);
                setBusinessTypeOther(nextOther);
                setError('');
              }}
              idPrefix="register"
            />

            <Field
              inputId="register-contact-phone"
              label="Contact number"
              icon={Phone}
              type="tel"
              autoComplete="tel"
              placeholder="e.g. 0977123456"
              value={contactPhone}
              onChange={(evt) => setContactPhone(evt.target.value)}
              required
            />
            <p className="text-xs text-slate-500">
              CountUp may use this number to contact you. It is not your sign-in number.
            </p>

            <Field
              inputId="register-pin"
              label={c.pinLabel}
              icon={Lock}
              numeric
              digits={4}
              mono
              align="center"
              type="password"
              maxLength={4}
              placeholder="4 digits"
              value={pin}
              onChange={(evt) => setPin(evt.target.value)}
              required
            />

            <Field
              inputId="register-confirm-pin"
              label={c.pinRepeat}
              icon={Lock}
              numeric
              digits={4}
              mono
              align="center"
              type="password"
              maxLength={4}
              placeholder="4 digits"
              error={confirmPin.length === 4 && pin !== confirmPin ? c.pinsDontMatch : undefined}
              value={confirmPin}
              onChange={(evt) => setConfirmPin(evt.target.value)}
              required
            />

            <SubmitButton
              busy={busy}
              icon={ArrowRight}
              disabled={pin.length !== 4 || confirmPin.length !== 4}
            >
              {busy ? c.creatingShop : c.createShop}
            </SubmitButton>
          </form>
        )}

        {/* STEP 3C: RECOVER SHOP PIN WITH ONE-TIME RECOVERY CODE */}
        {step === 'recover_pin' && (
          <form onSubmit={(ev) => void handleRecoverPin(ev)} className="mt-1 space-y-4">
            <Field
              inputId="recovery-code-input"
              label={c.recoveryCodeLabel}
              icon={KeyRound}
              placeholder="CU-XXXX-XXXX-XXXX"
              value={recoveryCode}
              onChange={(evt) => setRecoveryCode(evt.target.value.toUpperCase())}
              inputClassName="font-mono uppercase tracking-wider"
              required
            />

            <Field
              inputId="recover-new-pin"
              label={c.newPin}
              icon={Lock}
              numeric
              digits={4}
              mono
              align="center"
              type="password"
              maxLength={4}
              placeholder="4 digits"
              value={pin}
              onChange={(evt) => setPin(evt.target.value)}
              required
            />

            <Field
              inputId="recover-confirm-pin"
              label={c.repeatNewPin}
              icon={Lock}
              numeric
              digits={4}
              mono
              align="center"
              type="password"
              maxLength={4}
              placeholder="4 digits"
              error={confirmPin.length === 4 && pin !== confirmPin ? c.newPinsDontMatch : undefined}
              value={confirmPin}
              onChange={(evt) => setConfirmPin(evt.target.value)}
              required
            />

            <SubmitButton
              busy={busy}
              icon={ArrowRight}
              disabled={pin.length !== 4 || confirmPin.length !== 4}
            >
              {busy ? c.resetting : c.resetPinOpen}
            </SubmitButton>

            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <LinkButton
                disabled={busy}
                onClick={() => {
                  setError('');
                  setStep('unlock_pin');
                }}
                className="w-full text-slate-500 hover:text-emerald-800"
              >
                {c.backToPin}
              </LinkButton>

              {pendingPinReset?.status === 'pending_wait' && (
                <Notice tone="warning">
                  <p className="font-bold">{c.waitingTitle}</p>
                  <p className="mt-1 font-medium">
                    {c.waitingBody(new Date(pendingPinReset.availableAt).toLocaleString())}
                  </p>
                </Notice>
              )}

              {pendingPinReset?.status === 'ready' && (
                <SecondaryButton
                  disabled={busy}
                  className="border-emerald-300 bg-emerald-50 font-bold text-emerald-900 hover:bg-emerald-100"
                  onClick={() => {
                    setError('');
                    setPin('');
                    setConfirmPin('');
                    setStep('complete_approved_reset');
                  }}
                >
                  {c.completeApproved}
                </SecondaryButton>
              )}
            </div>
          </form>
        )}

        {/* STEP 3D: COMPLETE ADMIN-APPROVED 72-HOUR PIN RESET */}
        {step === 'complete_approved_reset' && (
          <form onSubmit={(ev) => void handleCompleteApprovedReset(ev)} className="mt-1 space-y-4">
            <Notice tone="success">
              <p className="flex items-center gap-1.5 font-bold">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {c.approvedTitle}
              </p>
              <p className="mt-1 font-medium">{c.approvedBody}</p>
            </Notice>

            <Field
              inputId="approved-reset-new-pin"
              label={c.newPin}
              icon={Lock}
              numeric
              digits={4}
              mono
              align="center"
              type="password"
              maxLength={4}
              placeholder="4 digits"
              value={pin}
              onChange={(evt) => setPin(evt.target.value)}
              required
            />

            <Field
              inputId="approved-reset-confirm-pin"
              label={c.repeatNewPin}
              icon={Lock}
              numeric
              digits={4}
              mono
              align="center"
              type="password"
              maxLength={4}
              placeholder="4 digits"
              error={confirmPin.length === 4 && pin !== confirmPin ? c.newPinsDontMatch : undefined}
              value={confirmPin}
              onChange={(evt) => setConfirmPin(evt.target.value)}
              required
            />

            <SubmitButton
              busy={busy}
              icon={ArrowRight}
              disabled={pin.length !== 4 || confirmPin.length !== 4}
            >
              {busy ? c.savingPin : c.setNewPin}
            </SubmitButton>
          </form>
        )}
      </AuthShell>

      {legalDoc && <LegalPages initialDoc={legalDoc} onClose={() => setLegalDoc(null)} />}
    </>
  );
};
