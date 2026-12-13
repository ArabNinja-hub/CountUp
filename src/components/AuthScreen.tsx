import React, { useEffect, useState } from 'react';
import { useShop } from '../context/ShopContext';
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  BookOpen,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageSquareCode,
  Phone,
  ShieldCheck,
  Store,
  WifiOff,
} from 'lucide-react';
import { Language } from '../types';
import { authCopy } from '../i18n/screenText';
import { emailAuthCopy } from '../i18n/emailAuthText';
import type { ShopUnlockStatus } from '../auth/authService';
import type { PendingPinResetSummary } from '../../shared/edgeAuthDomain';
import { BrandMark } from './BrandMark';
import { LegalPages } from './LegalPages';
import { AdminLoginPanel } from './AdminLoginPanel';
import { TurnstileField } from './TurnstileField';

type CloudAuthStep =
  | 'email'
  | 'phone'
  | 'otp'
  | 'forgot_password'
  | 'new_password'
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
  const [step, setStep] = useState<CloudAuthStep>('email');
  const [pendingPinReset, setPendingPinReset] = useState<PendingPinResetSummary | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [emailCodeChannel, setEmailCodeChannel] = useState<'email' | 'sms'>('email');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [verifiedPhoneE164, setVerifiedPhoneE164] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [shopName, setShopName] = useState('');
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

  const langOptions: { code: Language; label: string }[] = [
    { code: 'en', label: 'English' },
    { code: 'bem', label: 'Ichibemba' },
    { code: 'nya', label: 'Chinyanja' },
  ];

  const c = authCopy[language] ?? authCopy.en;
  const e = emailAuthCopy[language] ?? emailAuthCopy.en;

  // A password reset link from the email opens this screen with `type=recovery`.
  useEffect(() => {
    const hash = typeof window === 'undefined' ? '' : window.location.hash;
    if (hash.includes('type=recovery')) {
      setStep('new_password');
    }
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
      <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-4 pt-3 sm:pt-5">
          <div className="flex items-center gap-1.5 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-xs ring-1 ring-slate-200/80">
            <Lock className="h-3.5 w-3.5 text-emerald-700" />
            <span>{c.lockedBadge}</span>
          </div>
          <button
            type="button"
            onClick={onOpenHelp}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            <span>{c.help}</span>
          </button>
        </div>

        <div className="px-4 pt-3 pb-4 text-center sm:pt-5 sm:pb-6">
          <BrandMark />
          <p className="mt-1 text-xs font-medium text-slate-500">{c.unlockOfflineNote}</p>
        </div>

        <div className="flex-1 flex flex-col justify-start px-4 pb-6">
          <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">{c.unlockShop(shop.name)}</h2>
            <p className="mt-1 text-xs text-slate-500 font-mono">{shop.ownerPhone}</p>

            {error && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleLocalUnlock(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="pin">
                  {t.pin}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4 digits"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-3.5 text-center font-mono text-base tracking-widest text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || pin.length !== 4}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-950 disabled:opacity-50"
              >
                <span>{busy ? c.unlocking : c.unlockBtn}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => void logout()}
                disabled={busy}
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{c.signOutShop}</span>
              </button>
            </form>
          </div>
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

  const applyUnlockStatus = (
    status: ShopUnlockStatus,
    verifiedMessage: string,
    registerMessage: string
  ) => {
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
  };

  const handleEmailSubmit = async (ev: React.FormEvent) => {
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
    setBusy(true);
    try {
      if (isRegistering) {
        setVerifiedEmail(email.trim().toLowerCase());
        const result = await registerShopEmailAccount(email, password, captchaToken);
        setEmailCodeChannel('email');
        setPassword('');
        if (result.needsEmailCode) {
          setStep('otp');
          setInfoMessage(e.codeSent(email.trim().toLowerCase()));
        } else {
          setStep('register_details');
          setInfoMessage(e.msgEmailVerifiedRegister);
        }
      } else {
        const status = await signInShopWithEmailPassword(email, password, captchaToken);
        setPassword('');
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
      setError(c.pinsDontMatch);
      return;
    }
    setBusy(true);
    try {
      const status = await saveNewShopPassword(password);
      setPassword('');
      setConfirmPin('');
      applyUnlockStatus(status, e.newPasswordSaved, e.msgEmailVerifiedRegister);
    } catch (err) {
      setError(err instanceof Error ? err.message : e.passwordTooShort);
    } finally {
      setBusy(false);
    }
  };

  const resetToEmailStep = () => {
    setStep('email');
    setOtpCode('');
    setPassword('');
    setPin('');
    setConfirmPin('');
    setRecoveryCode('');
    setError('');
    setInfoMessage('');
    setCaptchaReset((n) => n + 1);
  };

  const resetToPhoneStep = () => {
    setStep('phone');
    setOtpCode('');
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
      const status =
        emailCodeChannel === 'sms'
          ? await verifyPhoneVerificationCode(verifiedPhoneE164 || phone, otpCode)
          : await signInWithEmailCode(verifiedEmail || email, otpCode);
      setOtpCode('');
      applyUnlockStatus(
        status,
        emailCodeChannel === 'sms' ? c.msgPhoneVerified : e.msgEmailVerified,
        emailCodeChannel === 'sms' ? c.msgPhoneVerifiedRegister : e.msgEmailVerifiedRegister
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : c.invalidCode);
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!shopName.trim()) {
      setError(c.enterShopName);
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
      await completeShopRegistration(shopName.trim(), pin);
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

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      {/* Top Bar: Language + Help */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-4 pt-3 sm:pt-5">
        <div className="flex items-center space-x-1 rounded-xl bg-white/90 p-1 shadow-xs ring-1 ring-slate-200/80">
          <Globe className="ml-2 h-3.5 w-3.5 text-slate-400" />
          {langOptions.map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => setLanguage(opt.code)}
              className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                language === opt.code
                  ? 'bg-emerald-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onOpenHelp}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
        >
          <BookOpen className="h-4 w-4" />
          <span>{c.help}</span>
        </button>
      </div>

      {/* Brand Header */}
      <div className="px-4 pt-3 pb-4 text-center sm:pt-5 sm:pb-6">
        <BrandMark />
        <p className="mt-1 text-xs font-medium text-slate-500">{c.tagline}</p>
      </div>

      <div className="flex-1 flex flex-col justify-start px-4 pb-6">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
          {(step === 'email' || step === 'phone') && (
            <div className="mb-5 flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setIsRegistering(true);
                  setError('');
                  setInfoMessage('');
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  isRegistering
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {c.newShop}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRegistering(false);
                  setError('');
                  setInfoMessage('');
                  setAcceptedTerms(false);
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  !isRegistering
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {c.login}
              </button>
            </div>
          )}

          {step !== 'phone' && step !== 'email' && (
            <button
              type="button"
              onClick={emailCodeChannel === 'sms' ? resetToPhoneStep : resetToEmailStep}
              disabled={busy}
              className="mb-3 inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-emerald-800 hover:text-emerald-950"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>
                {emailCodeChannel === 'sms'
                  ? c.changePhone(verifiedPhoneE164 || phone)
                  : e.backToEmail}
              </span>
            </button>
          )}

          <div className="mb-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              {step === 'email' || step === 'phone'
                ? isRegistering
                  ? c.titleCreate
                  : c.titleSignIn
                : step === 'otp'
                  ? c.titleOtp
                  : step === 'forgot_password'
                    ? e.titleForgot
                    : step === 'new_password'
                      ? e.titleNewPassword
                      : step === 'register_details'
                        ? c.titleRegister
                        : step === 'unlock_pin'
                          ? c.titleUnlock
                          : c.titleRecover}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {step === 'email'
                ? isRegistering
                  ? e.subCreateEmail
                  : e.subSignInEmail
                : step === 'phone'
                  ? isRegistering
                    ? c.subCreate
                    : c.subSignIn
                  : step === 'otp'
                    ? c.subOtp
                    : step === 'forgot_password'
                      ? e.subForgot
                      : step === 'new_password'
                        ? e.subNewPassword
                        : step === 'register_details'
                          ? c.subRegister
                          : step === 'unlock_pin'
                            ? c.subUnlock
                            : c.subRecover}
            </p>
          </div>

          {!isOnline && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
              <span>{c.offlineNeedNet}</span>
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
            >
              {infoMessage}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          {/* STEP 1: EMAIL + PASSWORD + TURNSTILE */}
          {step === 'email' && (
            <form onSubmit={(ev) => void handleEmailSubmit(ev)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {e.emailLabel}
                </label>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="name@gmail.com"
                    value={email}
                    onChange={(evt) => setEmail(evt.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {e.passwordLabel}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={isRegistering ? 'new-password' : 'current-password'}
                    minLength={12}
                    placeholder="••••••••"
                    value={password}
                    onChange={(evt) => setPassword(evt.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white transition-all"
                    required
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">{e.passwordHint}</p>
              </div>

              {isRegistering && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {e.confirmPasswordLabel}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      id="auth-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(evt) => setConfirmPassword(evt.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white transition-all"
                      required
                    />
                  </div>
                </div>
              )}

              {isRegistering && (
                <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-700">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(evt) => setAcceptedTerms(evt.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
                  />
                  <span>
                    {e.termsPrefix}{' '}
                    <button
                      type="button"
                      aria-label="Read the terms of service"
                      onClick={() => setLegalDoc('terms')}
                      className="font-semibold text-emerald-800 underline"
                    >
                      {c.terms}
                    </button>{' '}
                    {e.termsAnd}{' '}
                    <button
                      type="button"
                      aria-label="Read the privacy policy"
                      onClick={() => setLegalDoc('privacy')}
                      className="font-semibold text-emerald-800 underline"
                    >
                      {c.privacy}
                    </button>
                  </span>
                </label>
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

              <button
                type="submit"
                disabled={
                  busy ||
                  !captchaReady ||
                  password.length < 12 ||
                  (isRegistering && (confirmPassword.length < 12 || !acceptedTerms))
                }
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>
                  {busy
                    ? isRegistering
                      ? e.creatingAccount
                      : e.signingIn
                    : isRegistering
                      ? e.ctaCreateAccount
                      : e.ctaSignIn}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => void handleSendEmailCode()}
                disabled={busy}
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{e.sendCodeInstead}</span>
              </button>

              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={busy}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <span className="text-base font-extrabold text-[#4285F4]">G</span>
                <span>{e.googleBtn}</span>
              </button>

              {!isRegistering && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfoMessage('');
                    setStep('forgot_password');
                  }}
                  disabled={busy}
                  className="flex min-h-[36px] w-full items-center justify-center text-xs font-semibold text-slate-600 hover:text-emerald-900"
                >
                  {e.forgotPassword}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfoMessage('');
                  setEmailCodeChannel('sms');
                  setStep('phone');
                }}
                disabled={busy}
                className="flex min-h-[36px] w-full items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-emerald-900"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{e.usePhoneInstead}</span>
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD: SEND A RESET LINK BY EMAIL */}
          {step === 'forgot_password' && (
            <form onSubmit={(ev) => void handleForgotPassword(ev)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {e.emailLabel}
                </label>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@gmail.com"
                    value={email}
                    onChange={(evt) => setEmail(evt.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <TurnstileField
                resetSignal={captchaReset}
                securityCheck={c.securityCheck}
                protectedNote={e.protectedEmail}
                onTokenChange={(token, ready) => {
                  setCaptchaToken(token);
                  setCaptchaReady(ready);
                }}
              />

              <button
                type="submit"
                disabled={busy || !captchaReady}
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>{busy ? e.sendingResetLink : e.sendResetLink}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* NEW PASSWORD AFTER OPENING THE RESET LINK */}
          {step === 'new_password' && (
            <form onSubmit={(ev) => void handleSaveNewPassword(ev)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {e.titleNewPassword}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    placeholder="••••••••"
                    value={password}
                    onChange={(evt) => setPassword(evt.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="repeat-new-password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {c.pinRepeat}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="repeat-new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    placeholder="••••••••"
                    value={confirmPin}
                    onChange={(evt) => setConfirmPin(evt.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || password.length < 12}
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>{busy ? e.savingPassword : e.savePassword}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STEP 1B: PHONE FALLBACK CODES */}
          {step === 'phone' && (
            <form onSubmit={(e) => void handleRequestOtp(e)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="auth-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {t.phoneNumber}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="auth-phone"
                    type="tel"
                    placeholder="0977 123 456"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white transition-all"
                    required
                  />
                </div>
              </div>

              <TurnstileField
                resetSignal={captchaReset}
                securityCheck={c.securityCheck}
                protectedNote={c.protectedNote}
                onTokenChange={(token, ready) => {
                  setCaptchaToken(token);
                  setCaptchaReady(ready);
                }}
              />

              <button
                type="submit"
                disabled={busy || !captchaReady}
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>{busy ? c.sendingCode : c.sendCode}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfoMessage('');
                  setStep('email');
                }}
                disabled={busy}
                className="flex min-h-[36px] w-full items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-emerald-900"
              >
                <AtSign className="h-3.5 w-3.5" />
                <span>{e.useEmailInstead}</span>
              </button>
            </form>
          )}

          {/* STEP 2: 6-DIGIT SMS OTP */}
          {step === 'otp' && (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="auth-otp"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {emailCodeChannel === 'sms' ? c.otpLabel : '6-digit code'}
                </label>
                <div className="relative">
                  <MessageSquareCode className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="auth-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-base font-mono tracking-widest text-center text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || otpCode.length !== 6}
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>{busy ? c.verifying : c.verifyCode}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STEP 3A: UNLOCK EXISTING SHOP ON NEW DEVICE WITH PIN */}
          {step === 'unlock_pin' && (
            <form onSubmit={(e) => void handleUnlockPin(e)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="unlock-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {t.pin}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="unlock-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4 digits"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-base font-mono tracking-widest text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || pin.length !== 4}
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>{busy ? c.unlocking : c.openShop}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setPin('');
                  setConfirmPin('');
                  setError('');
                  setStep('recover_pin');
                }}
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 text-xs font-bold text-emerald-800 hover:text-emerald-950"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{c.forgotPinLink}</span>
              </button>
            </form>
          )}

          {/* STEP 3B: COMPLETE NEW SHOP REGISTRATION */}
          {step === 'register_details' && (
            <form onSubmit={(e) => void handleCompleteRegistration(e)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="register-shop-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {t.shopName}
                </label>
                <div className="relative">
                  <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="register-shop-name"
                    type="text"
                    placeholder="e.g., Bwalya's Grocery"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {c.pinLabel}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="register-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4 digits"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-base font-mono tracking-widest text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-confirm-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {c.pinRepeat}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="register-confirm-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4 digits"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-base font-mono tracking-widest text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || pin.length !== 4 || confirmPin.length !== 4}
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>{busy ? c.creatingShop : c.createShop}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STEP 3C: RECOVER SHOP PIN WITH ONE-TIME RECOVERY CODE */}
          {step === 'recover_pin' && (
            <form onSubmit={(e) => void handleRecoverPin(e)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="recovery-code-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {c.recoveryCodeLabel}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="recovery-code-input"
                    type="text"
                    placeholder="CU-XXXX-XXXX-XXXX"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm font-mono uppercase tracking-wider text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="recover-new-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {c.newPin}
                </label>
                <input
                  id="recover-new-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4 digits"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-base font-mono tracking-widest text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="recover-confirm-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {c.repeatNewPin}
                </label>
                <input
                  id="recover-confirm-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4 digits"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-base font-mono tracking-widest text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={busy || pin.length !== 4 || confirmPin.length !== 4}
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>{busy ? c.resetting : c.resetPinOpen}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError('');
                  setStep('unlock_pin');
                }}
                className="flex min-h-[38px] w-full items-center justify-center text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                {c.backToPin}
              </button>

              {pendingPinReset?.status === 'pending_wait' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
                  <p className="font-bold">{c.waitingTitle}</p>
                  <p className="mt-1">
                    {c.waitingBody(new Date(pendingPinReset.availableAt).toLocaleString())}
                  </p>
                </div>
              )}

              {pendingPinReset?.status === 'ready' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    setPin('');
                    setConfirmPin('');
                    setStep('complete_approved_reset');
                  }}
                  className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  {c.completeApproved}
                </button>
              )}
            </form>
          )}

          {/* STEP 3D: COMPLETE ADMIN-APPROVED 72-HOUR PIN RESET */}
          {step === 'complete_approved_reset' && (
            <form onSubmit={(e) => void handleCompleteApprovedReset(e)} className="space-y-3.5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-950">
                <p className="font-bold">{c.approvedTitle}</p>
                <p className="mt-1">{c.approvedBody}</p>
              </div>

              <div>
                <label
                  htmlFor="approved-reset-new-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {c.newPin}
                </label>
                <input
                  id="approved-reset-new-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4 digits"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-base font-mono tracking-widest text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="approved-reset-confirm-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {c.repeatNewPin}
                </label>
                <input
                  id="approved-reset-confirm-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4 digits"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-base font-mono tracking-widest text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={busy || pin.length !== 4 || confirmPin.length !== 4}
                className="w-full min-h-[48px] bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm flex items-center justify-center space-x-2 text-sm transition-colors"
              >
                <span>{busy ? c.savingPin : c.setNewPin}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        {/* Footer notes + legal links */}
        <div className="max-w-md w-full mx-auto mt-5 text-center space-y-2">
          <p className="text-xs text-slate-500">{c.footer}</p>
          <div className="flex items-center justify-center space-x-3 text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-emerald-700 underline"
            >
              {c.privacy}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-emerald-700 underline"
            >
              {c.terms}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalDoc('security')}
              className="hover:text-emerald-700 underline"
            >
              {c.security}
            </button>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowAdminSignIn(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-500 hover:bg-white/70 hover:text-emerald-800"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {c.adminSignIn}
            </button>
          </div>
        </div>
      </div>

      {legalDoc && <LegalPages initialDoc={legalDoc} onClose={() => setLegalDoc(null)} />}
    </div>
  );
};
