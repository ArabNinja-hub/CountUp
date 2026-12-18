/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { ShopProvider, useShop } from './context/ShopContext';
import { hasOpenedPasswordRecoveryLink, subscribeToPasswordRecovery } from './auth/authService';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Navigation } from './components/Navigation';
import { SellScreen } from './components/SellScreen';
import { HomeScreen } from './components/HomeScreen';
import { StockScreen } from './components/StockScreen';
import { CreditBookScreen } from './components/CreditBookScreen';
import { ReportsScreen } from './components/ReportsScreen';
import { PlanScreen } from './components/PlanScreen';
import { SubscriptionReadOnlyNotice } from './components/SubscriptionReadOnlyNotice';
import { AdminScreen } from './components/AdminScreen';
import { AuthScreen } from './components/AuthScreen';
import { OfflineNotice } from './components/OfflineNotice';
import { ToastProvider, useToast } from './components/Toast';
import { LegalPages } from './components/LegalPages';
import { HelpGuide } from './components/HelpGuide';
import { RecoveryCodeModal } from './components/RecoveryCodeModal';
import { WelcomeTransition } from './components/WelcomeTransition';
import { SupportPage } from './components/SupportPage';
import icon from '/brand/icon.png';

const ADMIN_VIEW_STORAGE_KEY = 'countup_admin_view_open';

function readAdminViewOpen(): boolean {
  try {
    return localStorage.getItem(ADMIN_VIEW_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeAdminViewOpen(open: boolean): void {
  try {
    if (open) localStorage.setItem(ADMIN_VIEW_STORAGE_KEY, '1');
    else localStorage.removeItem(ADMIN_VIEW_STORAGE_KEY);
  } catch {
    // Storage can be blocked in private mode; persistence is optional.
  }
}

// On phones the admin sections become a fixed bottom bar (like the shop app),
// so every section stays visible without horizontal scrolling.
const ADMIN_MOBILE_NAV_CSS = `
@media (max-width: 1023px) {
  body:has(nav[aria-label='Admin console sections']) {
    padding-bottom: calc(4.5rem + env(safe-area-inset-bottom));
  }
  body:has(nav[aria-label='Admin console sections']) nav[aria-label='Admin console sections'] {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 40;
    margin: 0;
    padding: 0.4rem 0.5rem calc(0.4rem + env(safe-area-inset-bottom));
    border-radius: 1.1rem 1.1rem 0 0;
    border-width: 1px 0 0;
    background: rgba(255, 255, 255, 0.97);
    box-shadow: 0 -8px 30px rgba(15, 23, 42, 0.10);
    backdrop-filter: blur(12px);
  }
  body:has(nav[aria-label='Admin console sections']) nav[aria-label='Admin console sections'] > div {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.3rem;
    overflow: visible;
    padding-bottom: 0;
  }
  body:has(nav[aria-label='Admin console sections']) nav[aria-label='Admin console sections'] button {
    position: relative;
    flex-direction: column;
    justify-content: center;
    gap: 0.15rem;
    min-height: 54px;
    padding: 0.35rem 0.2rem;
    text-align: center;
    border-radius: 0.85rem;
  }
  body:has(nav[aria-label='Admin console sections']) nav[aria-label='Admin console sections'] button > span:not(:last-child) {
    font-size: clamp(8px, 2.5vw, 10px);
    line-height: 1.1;
    max-width: 100%;
    white-space: nowrap;
  }
  body:has(nav[aria-label='Admin console sections']) nav[aria-label='Admin console sections'] button > span:last-child {
    position: absolute;
    top: 3px;
    right: 4px;
    margin: 0;
    padding: 1px 5px;
    font-size: 9px;
  }
}
`;

const MainAppContent: React.FC = () => {
  const {
    shop,
    user,
    isAdmin,
    isOnline,
    isScreenLocked,
    pendingRecoveryCode,
    clearPendingRecoveryCode,
    welcomeShopName,
    closeWelcome,
    cancelEmailLogin,
    activeTab,
    setActiveTab,
    isLoading,
    sales,
    items,
    archivedItems,
    stockMovements,
    stockConflicts,
    customers,
    creditPayments,
    expenses,
    subscription,
    shop: shopData,
  } = useShop();

  const { notify } = useToast();
  // A password reset link signs the person in through Supabase. Keep the
  // "set a new password" screen open until the new password is saved.
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() =>
    hasOpenedPasswordRecoveryLink()
  );
  useEffect(() => subscribeToPasswordRecovery(setIsPasswordRecovery), []);
  const [isPlanOpen, setIsPlanOpen] = useState(false);
  const [addProductFromHome, setAddProductFromHome] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(() => readAdminViewOpen());
  const autoOpenedAdminRef = React.useRef(isAdminOpen);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [legalPage, setLegalPage] = useState<'privacy' | 'terms' | 'security' | null>(null);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const openHelp = useCallback(() => setIsHelpOpen(true), []);
  const closeHelp = useCallback(() => setIsHelpOpen(false), []);

  // Keep the admin console open across page reloads while the verified admin
  // session is still valid. A missing session closes it and clears the flag.
  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      writeAdminViewOpen(false);
      setIsAdminOpen(false);
      return;
    }
    if (autoOpenedAdminRef.current && !isAdmin) {
      // The restored session is no longer admin/MFA verified; go to sign in.
      autoOpenedAdminRef.current = false;
      writeAdminViewOpen(false);
      setIsAdminOpen(false);
      return;
    }
    if (isAdminOpen && isAdmin) writeAdminViewOpen(true);
    else if (!isAdminOpen) writeAdminViewOpen(false);
  }, [isLoading, user, isAdmin, isAdminOpen]);

  const exitAdmin = async () => {
    autoOpenedAdminRef.current = false;
    writeAdminViewOpen(false);
    if (!shop) {
      try {
        await cancelEmailLogin();
      } catch {
        notify('Could not sign out', { kind: 'error', detail: 'Please try again.' });
        return;
      }
    }
    setIsAdminOpen(false);
  };

  const withHelp = (content: React.ReactNode) => (
    <>
      {content}
      {pendingRecoveryCode && (
        <RecoveryCodeModal
          recoveryCode={pendingRecoveryCode}
          onConfirmSaved={clearPendingRecoveryCode}
        />
      )}
      {isHelpOpen && <HelpGuide onClose={closeHelp} />}
    </>
  );

  // Handle custom events from Header
  useEffect(() => {
    const handleOpenPlan = () => setIsPlanOpen(true);
    const handleOpenAdmin = () => {
      if (isAdmin && shopData) setIsAdminOpen(true);
    };
    const handleOpenLegal = (e: CustomEvent) =>
      setLegalPage(e.detail as 'privacy' | 'terms' | 'security');
    const handleOpenSupport = () => setIsSupportOpen(true);
    const handleExportData = () => {
      // Export all data as JSON (Shop contains no plain-text PIN)
      const exportData = {
        format: 'countup-backup-v2',
        shop: shopData ?? null,
        subscription,
        items,
        archivedItems,
        stockMovements,
        stockConflicts,
        sales,
        customers,
        creditPayments,
        expenses,
        exportedAt: new Date().toISOString(),
        version: '2.0',
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `countup-backup-${shopData?.name || 'shop'}-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    window.addEventListener('open-plan', handleOpenPlan as EventListener);
    window.addEventListener('open-support', handleOpenSupport as EventListener);
    window.addEventListener('open-admin', handleOpenAdmin as EventListener);
    window.addEventListener('open-legal', handleOpenLegal as EventListener);
    window.addEventListener('export-data', handleExportData as EventListener);

    return () => {
      window.removeEventListener('open-plan', handleOpenPlan as EventListener);
      window.removeEventListener('open-support', handleOpenSupport as EventListener);
      window.removeEventListener('open-admin', handleOpenAdmin as EventListener);
      window.removeEventListener('open-legal', handleOpenLegal as EventListener);
      window.removeEventListener('export-data', handleExportData as EventListener);
    };
  }, [
    shopData,
    isAdmin,
    subscription,
    items,
    archivedItems,
    stockMovements,
    stockConflicts,
    sales,
    customers,
    creditPayments,
    expenses,
  ]);

  if (isLoading && !shop) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center">
          <img
            src={icon}
            alt="Countup"
            className="w-12 h-12 object-contain mx-auto mb-4 select-none"
          />
          <div className="w-10 h-10 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <h2 className="font-bold text-slate-900 text-sm tracking-tight">CountUp</h2>
          <p className="text-xs text-slate-500 mt-1">Opening your shop…</p>
        </div>
      </div>
    );
  }

  // Explicit render-time authorization is required, including for the no-shop
  // admin sign-in. A custom browser event alone can never open the console.
  if (isAdminOpen && isAdmin && user) {
    return withHelp(
      <div className="min-h-screen bg-[#f4f7f5] text-slate-900">
        <style>{ADMIN_MOBILE_NAV_CSS}</style>
        <AdminScreen onBack={() => void exitAdmin()} exitLabel={shop ? 'Exit admin' : 'Sign out'} />
      </div>
    );
  }

  if (isAdminOpen && user && !shop && !isAdmin) {
    return withHelp(
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-extrabold text-slate-900">Admin access unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">
            {isOnline
              ? 'We could not verify admin access. Please sign in again.'
              : 'Connect to the internet to verify admin access.'}
          </p>
          <button
            onClick={() => void exitAdmin()}
            className="mt-4 min-h-[44px] w-full rounded-xl bg-emerald-900 px-4 text-sm font-bold text-white"
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  if (!shop || isScreenLocked || isPasswordRecovery) {
    return withHelp(
      <AuthScreen onOpenHelp={openHelp} onAdminSignedIn={() => setIsAdminOpen(true)} />
    );
  }

  // A brand-new shop greets its owner once, then opens on its own.
  if (welcomeShopName) {
    return <WelcomeTransition shopName={welcomeShopName} onDone={closeWelcome} />;
  }

  if (isSupportOpen) {
    return withHelp(
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <SupportPage onClose={() => setIsSupportOpen(false)} />
      </div>
    );
  }

  if (legalPage) {
    return withHelp(
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <LegalPages initialDoc={legalPage} onClose={() => setLegalPage(null)} />
      </div>
    );
  }

  if (isPlanOpen) {
    return withHelp(
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <PlanScreen onClose={() => setIsPlanOpen(false)} />
      </div>
    );
  }

  return withHelp(
    <>
      <div inert={isLoading} className="min-h-screen bg-[#f5f7f5] text-slate-900 font-sans">
        {/* Desktop sidebar + content shell */}
        <div className="md:flex md:min-h-screen">
          <Sidebar />

          <div className="flex-1 min-w-0 flex flex-col">
            {/* Top Header */}
            <Header onOpenHelp={openHelp} />

            {/* Read-only renewal notice when the trial or plan has ended */}
            <SubscriptionReadOnlyNotice onOpenPlan={() => setIsPlanOpen(true)} />

            {/* Offline sync notice toast */}
            <OfflineNotice />

            {/* Active Tab Screen */}
            <main className="workspace-main flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-9 py-5 sm:py-8 pb-48 md:pb-10">
              {activeTab === 'home' && (
                <HomeScreen
                  onOpenHelp={openHelp}
                  onAddProduct={() => {
                    setAddProductFromHome(true);
                    setActiveTab('stock');
                  }}
                />
              )}
              {activeTab === 'sell' && (
                <SellScreen
                  onOpenPlan={() => setIsPlanOpen(true)}
                  onGoToStock={() => setActiveTab('stock')}
                />
              )}
              {activeTab === 'stock' && (
                <StockScreen
                  initialAdd={addProductFromHome}
                  onConsumedInitialAdd={() => setAddProductFromHome(false)}
                />
              )}
              {activeTab === 'credit' && <CreditBookScreen />}
              {activeTab === 'reports' && <ReportsScreen />}
            </main>

            {/* Mobile-Only Bottom Navigation */}
            <Navigation />
          </div>
        </div>
      </div>
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4 text-center"
        >
          <div className="rounded-2xl bg-white p-6 text-sm font-bold text-slate-900 shadow-xl">
            Deleting shop and data… Please keep this page open.
          </div>
        </div>
      )}
    </>
  );
};

export default function App() {
  return (
    <ToastProvider>
      <ShopProvider>
        <MainAppContent />
      </ShopProvider>
    </ToastProvider>
  );
}
