import React from 'react';
import { useShop } from '../context/ShopContext';
import { Home, ShoppingBag, Boxes, BookUser, BarChart3 } from 'lucide-react';
import { ActiveTab } from '../types';

export const Navigation: React.FC = () => {
  const { activeTab, setActiveTab, t, items, customers } = useShop();

  // Low stock counter
  const lowStockCount = items.filter((i) => i.quantity <= i.lowStockThreshold).length;

  // Customers with outstanding credit
  const debtCustomerCount = customers.filter((c) => c.totalOwed > 0).length;

  const tabs: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: t.tabHome, icon: Home },
    {
      id: 'sell',
      label: t.tabSell,
      icon: ShoppingBag,
    },
    {
      id: 'stock',
      label: t.tabStock,
      icon: Boxes,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'credit',
      label: t.tabCredit,
      icon: BookUser,
      badge: debtCustomerCount > 0 ? debtCustomerCount : undefined,
    },
    {
      id: 'reports',
      label: t.tabReports,
      icon: BarChart3,
    },
  ];

  return (
    <nav
      aria-label="Main navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-md shadow-[0_-8px_28px_rgba(15,23,42,0.07)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[72px] max-w-lg mx-auto">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-w-0 flex-col items-center justify-center px-0.5 pt-1 transition-colors ${
                isActive
                  ? 'text-emerald-900 font-extrabold'
                  : 'text-slate-500 hover:text-slate-800 font-semibold'
              }`}
            >
              <div className="relative">
                <div
                  className={`flex h-8 w-11 items-center justify-center rounded-xl transition-colors ${
                    isActive
                      ? 'bg-emerald-100/90 text-emerald-900'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                {/* Badge indicator */}
                {tab.badge !== undefined && (
                  <span className="absolute -top-1 -right-1 bg-amber-600 text-white text-[10px] font-bold rounded-full h-4 min-w-[16px] px-1 flex items-center justify-center border-2 border-white shadow-xs">
                    {tab.badge}
                  </span>
                )}
              </div>

              <span className="mt-1 w-full truncate text-center text-[11px] leading-none tracking-tight">
                {tab.label}
              </span>

              {/* Active Tab Indicator */}
              {isActive && (
                <div className="absolute top-0 h-[3px] w-9 rounded-b-full bg-emerald-700" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
