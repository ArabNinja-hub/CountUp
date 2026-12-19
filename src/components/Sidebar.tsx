import React from 'react';
import { useShop } from '../context/ShopContext';
import { Home, ShoppingBag, Boxes, BookUser, BarChart3, Wifi, WifiOff } from 'lucide-react';
import { ActiveTab } from '../types';
import { useIndustry } from '../services/industryStore';
import icon from '/brand/icon.png';

// Sidebar takes no props; the plan screen lives in the Settings menu now.
export const Sidebar: React.FC = () => {
  const {
    shop,
    language,
    t,
    activeTab,
    setActiveTab,
    isOnline,
    pendingSyncCount,
    items,
    customers,
    subscription,
  } = useShop();
  const { industry } = useIndustry(shop?.id);
  const branded = language === 'en' ? industry : null;

  const lowStockCount = items.filter((i) => i.quantity <= i.lowStockThreshold).length;
  const debtCustomerCount = customers.filter((c) => c.totalOwed > 0).length;

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: t.tabHome, icon: Home },
    { id: 'sell', label: branded ? branded.sellLabel : t.tabSell, icon: ShoppingBag },
    {
      id: 'stock',
      label: branded ? branded.stockLabel : t.tabStock,
      icon: Boxes,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'credit',
      label: branded ? branded.creditLabel : t.tabCredit,
      icon: BookUser,
      badge: debtCustomerCount > 0 ? debtCustomerCount : undefined,
    },
    { id: 'reports', label: branded ? branded.reportsLabel : t.tabReports, icon: BarChart3 },
  ];

  const syncLabel = !isOnline
    ? 'Offline — saved on this phone'
    : pendingSyncCount > 0
      ? `Saving ${pendingSyncCount} change${pendingSyncCount === 1 ? '' : 's'}…`
      : 'Online — all saved';

  return (
    <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 shrink-0 border-r border-slate-200/80 bg-white sticky top-0 h-screen">
      {/* Brand */}
      <div className="h-[72px] flex items-center gap-3 px-6 border-b border-slate-100">
        <div className="w-10 h-10 rounded-xl bg-emerald-900 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
          <img src={icon} alt="Countup" className="w-7 h-7 object-contain" />
        </div>
        <div className="min-w-0">
          <p className="font-extrabold text-slate-900 text-[16px] leading-tight truncate">
            CountUp
          </p>
          <p className="text-[11px] text-emerald-700 font-semibold tracking-wide uppercase">
            {branded ? branded.workspaceLabel : 'Sales & stock'}
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group relative w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-emerald-50 text-emerald-900 shadow-[inset_0_0_0_1px_rgba(6,95,70,0.08)]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-7 bg-emerald-600 rounded-r-full" />
              )}
              <Icon
                className={`w-5 h-5 shrink-0 ${
                  isActive ? 'text-emerald-700' : 'text-slate-400 group-hover:text-slate-500'
                }`}
              />
              <span className="flex-1 text-left truncate">{item.label}</span>
              {item.badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-950 leading-tight">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer: sync status only */}
      <div className="p-3 border-t border-slate-100">
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium ${
            isOnline ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}
        >
          {isOnline ? (
            <Wifi className="w-4 h-4 shrink-0" />
          ) : (
            <WifiOff className="w-4 h-4 shrink-0" />
          )}
          <span className="truncate">{syncLabel}</span>
        </div>

        {/* Subscription status indicator (compact) */}
        <div className="mt-2 px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 text-slate-600">
          <div className="flex items-center justify-between">
            <span>Plan</span>
            <span
              className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                subscription.status === 'expired' || subscription.status === 'trial_expired'
                  ? 'bg-rose-100 text-rose-700'
                  : subscription.status === 'pending_payment'
                    ? 'bg-amber-100 text-amber-700'
                    : subscription.status === 'trial'
                      ? 'bg-emerald-100 text-emerald-700'
                      : subscription.status === 'rejected'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-slate-100 text-slate-700'
              }`}
            >
              {subscription.status === 'trial'
                ? `${subscription.daysRemaining}d trial`
                : subscription.status === 'active'
                  ? 'Active'
                  : subscription.status === 'trial_expired'
                    ? 'Trial ended'
                    : subscription.status === 'pending_payment'
                      ? 'Pending'
                      : subscription.status === 'rejected'
                        ? 'Rejected'
                        : 'Expired'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};
