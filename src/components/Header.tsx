import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useShop } from '../context/ShopContext';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Globe,
  Store,
  LogOut,
  ChevronDown,
  Settings,
  AlertTriangle,
  BookUser,
  Download,
  Lock,
  Shield,
  FileText,
  ShieldCheck,
  Trash2,
  KeyRound,
  CircleHelp,
  LifeBuoy,
  Clock3,
  Check,
  Briefcase,
  X,
} from 'lucide-react';
import { Language } from '../types';
import { menuCopy } from '../i18n/screenText';
import { menuExtra } from '../i18n/extraCopy';
import { businessTypeCopy } from '../i18n/businessTypeText';
import { BusinessTypeModal } from './BusinessTypeModal';
import { BusinessTypePrompt } from './BusinessTypePrompt';
import { DeleteShopModal } from './DeleteShopModal';
import { ChangePinModal } from './ChangePinModal';
import { DataTools } from './DataTools';
import { AccountAccess } from './AccountAccess';
import icon from '/brand/icon.png';

export const Header: React.FC<{ onOpenHelp: () => void }> = ({ onOpenHelp }) => {
  const {
    shop,
    t,
    language,
    setLanguage,
    isOnline,
    pendingSyncCount,
    isSyncing,
    syncNow,
    logout,
    lockScreen,
    acknowledgeSecurityNotice,
    acknowledgeSubscriptionNotice,
    cancelPendingPinReset,
    items,
    customers,
    isAdmin,
    subscription,
    setActiveTab,
  } = useShop();

  const [showLangMenu, setShowLangMenu] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showBusinessTypeModal, setShowBusinessTypeModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showDataTools, setShowDataTools] = useState(false);
  const [showAccountAccess, setShowAccountAccess] = useState(false);
  const [dismissingNotice, setDismissingNotice] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const settingsDrawerRef = useRef<HTMLDivElement>(null);
  const settingsCloseRef = useRef<HTMLButtonElement>(null);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setShowLangMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!showSettingsMenu) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    settingsCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowSettingsMenu(false);
        settingsButtonRef.current?.focus();
        return;
      }
      if (event.key !== 'Tab') return;
      const controls = settingsDrawerRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showSettingsMenu]);

  const closeSettings = () => {
    setShowSettingsMenu(false);
    settingsButtonRef.current?.focus();
  };

  const langNames: Record<Language, { label: string }> = {
    en: { label: 'English' },
    bem: { label: 'Ichibemba' },
    nya: { label: 'Chinyanja' },
  };

  const m = { ...(menuCopy[language] ?? menuCopy.en), ...(menuExtra[language] ?? menuExtra.en) };
  const bc = businessTypeCopy[language] ?? businessTypeCopy.en;

  const lowStockCount = items.filter((i) => i.quantity <= i.lowStockThreshold).length;
  const debtCustomerCount = customers.filter((c) => c.totalOwed > 0).length;

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-950/30 bg-gradient-to-r from-[#103d32] via-[#124b3b] to-[#175341] text-white shadow-[0_4px_18px_rgba(16,61,50,0.08)]">
      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-9 py-3 flex items-center justify-between gap-2">
        {/* Left: Brand & Shop Info */}
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/70 bg-white shadow-xs">
            <img src={icon} alt="Countup" className="w-8 h-8 object-contain" />
          </div>
          <div className="min-w-0">
            <h1 className="font-extrabold text-[15px] sm:text-base text-white tracking-tight truncate">
              {shop?.name || 'Countup'}
            </h1>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-100/90 truncate">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  !isOnline
                    ? 'bg-amber-400'
                    : pendingSyncCount > 0
                      ? 'bg-sky-400'
                      : 'bg-emerald-300'
                }`}
              />
              <span className="truncate">
                {!isOnline
                  ? m.offline
                  : pendingSyncCount > 0
                    ? m.unsynced(pendingSyncCount)
                    : m.synced}
              </span>
              <span className="hidden sm:inline text-emerald-400">·</span>
              <span className="hidden sm:inline text-emerald-200/80">Kwacha (K)</span>
            </p>
          </div>
        </div>

        {/* Right: Actions (Sync status, Language, Settings Menu) */}
        <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">
          {/* Connectivity / Sync Button */}
          <button
            onClick={() => void syncNow()}
            title={isOnline ? t.onlineSynced : `${t.offlineSaved} (${pendingSyncCount})`}
            className={`flex h-9 w-9 sm:w-auto items-center justify-center space-x-1.5 text-xs px-0 sm:px-2.5 py-1.5 rounded-xl font-semibold transition-colors border ${
              !isOnline
                ? 'bg-amber-950/70 text-amber-200 border-amber-500/50'
                : pendingSyncCount > 0
                  ? 'bg-sky-950/70 text-sky-200 border-sky-500/50'
                  : 'bg-emerald-700/50 text-emerald-100 border-emerald-600/50 hover:bg-emerald-700'
            }`}
          >
            {isSyncing ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-300" />
            ) : !isOnline ? (
              <WifiOff className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span className="hidden sm:inline text-[11px]">
              {!isOnline
                ? m.offline
                : pendingSyncCount > 0
                  ? m.unsynced(pendingSyncCount)
                  : m.synced}
            </span>
          </button>

          {/* Language Switcher Dropdown */}
          <div className="relative" ref={langMenuRef}>
            <button
              onClick={() => {
                setShowLangMenu(!showLangMenu);
                setShowSettingsMenu(false);
              }}
              aria-label={m.changeLanguage}
              className="flex h-9 min-h-[36px] items-center gap-1 rounded-xl border border-emerald-600/40 bg-emerald-50 px-2.5 text-xs font-extrabold uppercase tracking-wider text-emerald-900 transition-colors hover:bg-white"
            >
              <Globe className="hidden sm:block w-3.5 h-3.5 text-emerald-700" />
              <span>{language.toUpperCase()}</span>
              <ChevronDown className="hidden sm:block w-3 h-3 text-emerald-700 opacity-70" />
            </button>

            {showLangMenu && (
              <div className="absolute right-0 mt-2 w-40 bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 text-slate-900 z-50">
                <div className="px-3 py-1.5 border-b border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {m.language}
                  </span>
                </div>
                {(Object.keys(langNames) as Language[]).map((langKey) => (
                  <button
                    key={langKey}
                    onClick={() => {
                      setLanguage(langKey);
                      setShowLangMenu(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs hover:bg-slate-50 transition-colors ${
                      language === langKey
                        ? 'font-bold text-emerald-700 bg-emerald-50'
                        : 'text-slate-700'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      {langNames[langKey].label}
                      {language === langKey && <Check className="h-3.5 w-3.5 text-emerald-700" />}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenHelp}
            aria-label={m.helpGuide}
            title={m.helpGuide}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-700/50 bg-emerald-800/50 text-emerald-50 transition-colors hover:bg-emerald-700"
          >
            <CircleHelp className="w-[18px] h-[18px]" />
          </button>

          {/* Settings Menu (replaces Shop Profile Menu) */}
          <div className="relative">
            <button
              ref={settingsButtonRef}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={showSettingsMenu}
              onClick={() => {
                setShowSettingsMenu(!showSettingsMenu);
                setShowLangMenu(false);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-600/50 bg-emerald-700/60 text-white transition-colors hover:bg-emerald-700"
              aria-label={m.settings}
            >
              <Settings className="w-4 h-4" />
            </button>

            {showSettingsMenu &&
              createPortal(
                <div className="fixed inset-0 z-[80] flex justify-end text-slate-900">
                  <div
                    className="settings-drawer-backdrop absolute inset-0 bg-slate-950/45"
                    aria-hidden="true"
                    onClick={closeSettings}
                  />
                  <div
                    ref={settingsDrawerRef}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="settings-drawer-title"
                    className="settings-drawer relative flex h-full w-[min(62vw,390px)] flex-col overflow-hidden rounded-l-3xl border-l border-white/70 bg-white shadow-[-20px_0_60px_rgba(15,23,42,0.2)] sm:w-[390px] sm:rounded-none [&_svg]:shrink-0"
                  >
                    <div className="border-b border-slate-100 bg-gradient-to-br from-emerald-50/80 to-white px-4 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 sm:pb-5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700">
                            CountUp
                          </p>
                          <h2
                            id="settings-drawer-title"
                            className="mt-1 text-xl font-bold tracking-tight text-slate-950"
                          >
                            {m.settings}
                          </h2>
                        </div>
                        <button
                          ref={settingsCloseRef}
                          type="button"
                          onClick={closeSettings}
                          aria-label={t.close}
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-100 bg-white/90 p-2.5 sm:mt-5 sm:gap-3 sm:p-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                          <Store className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {shop?.name || 'CountUp'}
                          </p>
                          {shop?.ownerPhone && (
                            <p className="mt-0.5 text-xs text-slate-500">{shop.ownerPhone}</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-4">
                      <div className="py-2">
                        <p className="px-3 pb-2 pt-4 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                          {m.groupShop}
                        </p>
                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            setShowBusinessTypeModal(true);
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50"
                        >
                          <Briefcase className="w-4 h-4 text-emerald-700" />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">{bc.settingsRow}</p>
                            <p className="truncate text-xs text-slate-500">{bc.changeHint}</p>
                          </div>
                        </button>
                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            window.dispatchEvent(new CustomEvent('open-support'));
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-emerald-50 text-slate-700 transition-colors"
                        >
                          <LifeBuoy className="w-4 h-4 text-emerald-700" />
                          <span className="font-semibold">Support</span>
                        </button>
                        {/* Subscription / Plan */}
                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            window.dispatchEvent(new CustomEvent('open-plan'));
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-slate-50 text-slate-700 transition-colors"
                        >
                          <Store className="w-4 h-4 text-emerald-600" />
                          <div className="flex-1">
                            <p className="font-semibold">{m.subscription}</p>
                            <p className="text-xs text-slate-500">{m.subscriptionHint}</p>
                          </div>
                        </button>

                        <p className="px-3 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                          {m.groupAccount}
                        </p>
                        {/* Legal */}
                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            window.dispatchEvent(
                              new CustomEvent('open-legal', { detail: 'privacy' })
                            );
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-slate-50 text-slate-700 transition-colors"
                        >
                          <FileText className="w-4 h-4 text-slate-500" />
                          <span>{m.privacy}</span>
                        </button>

                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            window.dispatchEvent(
                              new CustomEvent('open-legal', { detail: 'terms' })
                            );
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-slate-50 text-slate-700 transition-colors"
                        >
                          <Shield className="w-4 h-4 text-slate-500" />
                          <span>{m.terms}</span>
                        </button>

                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            window.dispatchEvent(
                              new CustomEvent('open-legal', { detail: 'security' })
                            );
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-slate-50 text-slate-700 transition-colors"
                        >
                          <Lock className="w-4 h-4 text-slate-500" />
                          <span>{m.security}</span>
                        </button>

                        {isAdmin && (
                          <button
                            onClick={() => {
                              setShowSettingsMenu(false);
                              window.dispatchEvent(new CustomEvent('open-admin'));
                            }}
                            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-slate-50 text-slate-700 transition-colors"
                          >
                            <ShieldCheck className="w-4 h-4 text-emerald-700" />
                            <div className="flex-1">
                              <p className="font-semibold">{m.platformAdmin}</p>
                              <p className="text-xs text-slate-500">{m.platformAdminHint}</p>
                            </div>
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            setShowAccountAccess(true);
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-slate-50 text-slate-700 transition-colors"
                        >
                          <KeyRound className="w-4 h-4 text-emerald-700" />
                          <span>{m.accountAccess}</span>
                        </button>

                        {/* Change PIN */}
                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            setShowPinModal(true);
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-slate-50 text-slate-700 transition-colors"
                        >
                          <KeyRound className="w-4 h-4 text-slate-500" />
                          <span>{m.changePin}</span>
                        </button>

                        {/* One place for backups, CSV exports and legacy import. */}
                        <button
                          onClick={() => {
                            setShowSettingsMenu(false);
                            setShowDataTools(true);
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-slate-50 text-slate-700 transition-colors"
                        >
                          <Download className="w-4 h-4 text-slate-500" />
                          <span>{m.dataBackups}</span>
                        </button>
                      </div>

                      <div className="my-1 border-t border-slate-100" />

                      <button
                        onClick={() => {
                          setShowSettingsMenu(false);
                          lockScreen();
                        }}
                        className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors font-medium"
                      >
                        <Lock className="w-4 h-4 text-emerald-700" />
                        <span>{m.lockScreen}</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowSettingsMenu(false);
                          setShowDeleteModal(true);
                        }}
                        className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{m.deleteShop}</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowSettingsMenu(false);
                          void logout();
                        }}
                        className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors font-medium"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{t.logout}</span>
                      </button>
                    </div>
                  </div>
                </div>,
                document.body
              )}
          </div>
        </div>
      </div>

      <BusinessTypePrompt />

      {/* Security Alert Banner (e.g., when platform support reset new-device PIN lockout) */}
      {shop?.securityNotice && (
        <div
          role="alert"
          className="border-b border-rose-300 bg-rose-50 px-3 py-2.5 text-rose-950 sm:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-xs leading-relaxed">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <span className="font-semibold">{shop.securityNotice}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {shop.securityNotice.toLowerCase().includes('72-hour') && (
                <button
                  type="button"
                  disabled={dismissingNotice || !isOnline}
                  onClick={async () => {
                    setDismissingNotice(true);
                    try {
                      await cancelPendingPinReset();
                    } finally {
                      setDismissingNotice(false);
                    }
                  }}
                  className="rounded-lg bg-amber-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-amber-950 disabled:opacity-50"
                >
                  Cancel Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPinModal(true)}
                className="rounded-lg bg-rose-800 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-900"
              >
                Change PIN
              </button>
              <button
                type="button"
                disabled={dismissingNotice || !isOnline}
                onClick={async () => {
                  setDismissingNotice(true);
                  try {
                    await acknowledgeSecurityNotice();
                  } finally {
                    setDismissingNotice(false);
                  }
                }}
                className="rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-900 hover:bg-rose-100 disabled:opacity-50"
              >
                {dismissingNotice ? 'Dismissing…' : 'Dismiss alert'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subscription Status Notice (kept separate from PIN/security alerts) */}
      {shop?.subscriptionNotice && (
        <div
          role="status"
          className="border-b border-sky-200 bg-sky-50 px-3 py-2 text-sky-950 sm:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-xs leading-relaxed">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
              <span className="font-medium">{shop.subscriptionNotice}</span>
            </div>
            <button
              type="button"
              disabled={dismissingNotice || !isOnline}
              onClick={async () => {
                setDismissingNotice(true);
                try {
                  await acknowledgeSubscriptionNotice();
                } finally {
                  setDismissingNotice(false);
                }
              }}
              className="self-start rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-xs font-bold text-sky-900 hover:bg-sky-100 disabled:opacity-50 sm:self-auto"
            >
              {dismissingNotice ? 'Dismissing…' : 'Dismiss'}
            </button>
          </div>
        </div>
      )}

      {/* In-app renewal reminder: 7 days, 3 days, and expiry day. No auto-charge. */}
      {subscription.renewalReminder &&
        (subscription.status === 'trial' || subscription.status === 'active') && (
          <div
            role="status"
            className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-amber-950 sm:px-6"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2 text-xs leading-relaxed">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span className="font-semibold">
                  {subscription.renewalReminder === '7_days'
                    ? 'Your CountUp access ends in 7 days. You can renew manually when ready.'
                    : subscription.renewalReminder === '3_days'
                      ? 'Your CountUp access ends in 3 days. Renew manually to avoid interruption.'
                      : 'Your CountUp access ends today. Renew manually to keep recording sales.'}{' '}
                  CountUp never charges you automatically.
                </span>
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-plan'))}
                className="min-h-[36px] self-start rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-950 sm:self-auto"
              >
                Renew manually
              </button>
            </div>
          </div>
        )}

      {/* Low Stock / Credit Alert Bar (only when there are alerts). Each chip opens the screen to fix it. */}
      {(lowStockCount > 0 || debtCustomerCount > 0) && (
        <div className="px-3 sm:px-6 py-2 bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-2 text-xs">
            {lowStockCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('stock')}
                className="flex min-h-8 items-center space-x-1.5 rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900 transition-colors hover:bg-amber-200"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="font-semibold">{m.lowOnStock(lowStockCount)}</span>
                <span className="font-bold">{m.restock}</span>
              </button>
            )}
            {debtCustomerCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('credit')}
                className="flex min-h-8 items-center space-x-1.5 rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900 transition-colors hover:bg-amber-200"
              >
                <BookUser className="w-3.5 h-3.5 shrink-0" />
                <span className="font-semibold">{m.owesYou(debtCustomerCount)}</span>
                <span className="font-bold">{m.openCreditBook}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {showBusinessTypeModal && (
        <BusinessTypeModal onClose={() => setShowBusinessTypeModal(false)} />
      )}
      {showAccountAccess && <AccountAccess onClose={() => setShowAccountAccess(false)} />}
      {showDataTools && <DataTools onClose={() => setShowDataTools(false)} />}
      {showPinModal && <ChangePinModal onClose={() => setShowPinModal(false)} />}
      {showDeleteModal && <DeleteShopModal onClose={() => setShowDeleteModal(false)} />}
    </header>
  );
};
