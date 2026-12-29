import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShop } from '../context/ShopContext';
import {
  Search,
  Plus,
  Minus,
  AlertTriangle,
  UserPlus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Lock,
  CheckCircle2,
  Receipt,
  UserRound,
} from 'lucide-react';
import { Item, PaymentType, Customer } from '../types';
import { useToast } from './Toast';
import { ConfirmDialog } from './ConfirmDialog';
import {
  formatKwacha,
  formatKwachaCompact,
  sanitizeMoneyInput,
  sanitizePhoneInput,
} from '../utils/format';
import { addKwacha, localDateKey, multiplyKwacha, parseKwachaToNgwee } from '../utils/money';
import { summarizeLedger } from '../utils/ledger';
import { sellCopy } from '../i18n/screenText';
import {
  businessEntryCopy,
  entryCategoryLabel,
  entryDetailsEntries,
} from '../i18n/businessEntryText';
import { getBusinessEntryConfig } from '../../shared/businessEntryTypes';
import { useIndustry } from '../services/industryStore';
import { productVisual } from '../utils/productVisual';

interface CartItem {
  item: Item;
  quantity: number;
}

interface SellScreenProps {
  onOpenPlan: () => void;
  onGoToStock: () => void;
}

export const SellScreen: React.FC<SellScreenProps> = ({ onOpenPlan, onGoToStock }) => {
  const {
    shop,
    items,
    customers,
    addCustomer,
    recordSale,
    t,
    subscription,
    isShopDeactivated,
    sales,
    creditPayments,
    language,
  } = useShop();
  const c = sellCopy[language] ?? sellCopy.en;
  const entryCopy = businessEntryCopy[language] ?? businessEntryCopy.en;
  const { businessType } = useIndustry(shop?.id);
  const entryConfig = getBusinessEntryConfig(businessType);

  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [mobileCheckoutOpen, setMobileCheckoutOpen] = useState(false);
  const [paymentType, setPaymentType] = useState<PaymentType>('cash');
  const [cashTendered, setCashTendered] = useState('');
  const [momoOperator, setMomoOperator] = useState<'airtel' | 'mtn' | 'zamtel'>('airtel');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [isAddingNewCustomer, setIsAddingNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const [paymentReference, setPaymentReference] = useState('');
  const [saleNote, setSaleNote] = useState('');
  const [creditError, setCreditError] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const { notify } = useToast();

  // Success modal
  const [lastCompletedSale, setLastCompletedSale] = useState<{
    total: number;
    changeGiven?: number;
    receiptNumber?: string;
    paymentType: PaymentType;
    momoOperator?: 'airtel' | 'mtn' | 'zamtel';
    customerName?: string;
  } | null>(null);

  // Live "today" figures — recomputed from the sales collection, which the context
  // keeps in sync in real time, so the numbers change the instant a sale is saved.
  const today = useMemo(() => {
    const date = localDateKey();
    const todaySales = sales.filter(
      (sale) => (sale.localDate || localDateKey(new Date(sale.createdAt))) === date
    );
    const todayPayments = creditPayments.filter(
      (payment) => (payment.localDate || localDateKey(new Date(payment.createdAt))) === date
    );
    const summary = summarizeLedger(todaySales, todayPayments, []);
    return {
      count: todaySales.length,
      total: summary.sales,
      cash: summary.moneyReceived,
      credit: summary.creditSales,
      profit: summary.profit,
      missingCostRevenue: summary.missingCostRevenue,
    };
  }, [sales, creditPayments]);

  // Filter & sort items: Most recently sold items appear first!
  const sortedItems = useMemo(() => {
    let result = [...items];

    // Filter by search query (name, category or item details)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((i) => {
        if (i.name.toLowerCase().includes(q)) return true;
        if ((i.category ?? '').toLowerCase().includes(q)) return true;
        if (entryCategoryLabel(entryCopy, i.category).toLowerCase().includes(q)) return true;
        return entryDetailsEntries(entryCopy, entryConfig, i.details).some(
          (entry) => entry.value.toLowerCase().includes(q) || entry.label.toLowerCase().includes(q)
        );
      });
    }

    // Sort: items with lastSoldAt date come first (most recent first), then newly created items
    return result.sort((a, b) => {
      const timeA = a.lastSoldAt ? new Date(a.lastSoldAt).getTime() : 0;
      const timeB = b.lastSoldAt ? new Date(b.lastSoldAt).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, searchQuery, entryCopy, entryConfig]);

  // Cart helpers. Quantity can never exceed what is actually on the shelf, so the
  // stock book and the sale can't disagree — the shopkeeper gets a plain warning
  // instead of a silently impossible sale.
  const addToCart = (item: Item) => {
    const inCart = cart.find((ci) => ci.item.id === item.id);
    const current = inCart?.quantity ?? 0;
    if (item.quantity <= 0) {
      notify(`${item.name} — ${t.outOfStock}`, {
        kind: 'error',
        detail: c.outOfStockNote,
      });
      return;
    }
    if (current >= item.quantity) {
      notify(c.onlyLeft(item.quantity, item.name), {
        kind: 'info',
        detail: c.wholeStockNote,
      });
      return;
    }
    setCart((prev) =>
      prev.some((ci) => ci.item.id === item.id)
        ? prev.map((ci) => (ci.item.id === item.id ? { ...ci, quantity: ci.quantity + 1 } : ci))
        : [...prev, { item, quantity: 1 }]
    );
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => {
      const existing = prev.find((ci) => ci.item.id === itemId);
      if (existing && existing.quantity > 1) {
        return prev.map((ci) =>
          ci.item.id === itemId ? { ...ci, quantity: ci.quantity - 1 } : ci
        );
      }
      return prev.filter((ci) => ci.item.id !== itemId);
    });
  };

  const deleteFromCart = (itemId: string) => {
    setCart((prev) => prev.filter((ci) => ci.item.id !== itemId));
  };

  // If stock changes elsewhere (a restock, an item sold on another screen), trim the
  // cart so it always matches what is really available.
  useEffect(() => {
    setCart((prev) =>
      prev
        .map((ci) => {
          const live = items.find((i) => i.id === ci.item.id);
          if (!live) return null;
          return { item: live, quantity: Math.min(ci.quantity, live.quantity) };
        })
        .filter((ci): ci is CartItem => Boolean(ci) && ci!.quantity > 0)
    );
  }, [items]);

  // Calculations
  const totalAmount = useMemo(() => {
    return addKwacha(...cart.map((ci) => multiplyKwacha(ci.item.sellingPrice, ci.quantity)));
  }, [cart]);

  const totalCost = useMemo(() => {
    return addKwacha(
      ...cart.map((ci) =>
        ci.item.buyingPriceKnown === false ? 0 : multiplyKwacha(ci.item.buyingPrice, ci.quantity)
      )
    );
  }, [cart]);

  const missingCostRevenue = useMemo(() => {
    return addKwacha(
      ...cart.map((ci) =>
        ci.item.buyingPriceKnown === false ? multiplyKwacha(ci.item.sellingPrice, ci.quantity) : 0
      )
    );
  }, [cart]);
  const estimatedProfit = addKwacha(totalAmount, -totalCost, -missingCostRevenue);

  const totalItemsCount = useMemo(() => {
    return cart.reduce((sum, ci) => sum + ci.quantity, 0);
  }, [cart]);

  const cashTenderInfo = useMemo(() => {
    if (!cashTendered.trim()) return { amount: totalAmount, change: 0, error: '' };
    try {
      const amount = parseKwachaToNgwee(cashTendered) / 100;
      if (amount < totalAmount) return { amount, change: 0, error: c.cashMustCover };
      return { amount, change: addKwacha(amount, -totalAmount), error: '' };
    } catch {
      return {
        amount: null,
        change: 0,
        error: c.badCash,
      };
    }
    // c changes with the language, so the error text follows it too
  }, [cashTendered, totalAmount, c]);

  // Handle Save Sale
  const handleSaveSale = async () => {
    if (cart.length === 0 || savingRef.current) return;

    if (!subscription.canRecordSales) {
      onOpenPlan();
      return;
    }

    setCreditError('');

    if (paymentType === 'cash' && cashTenderInfo.error) {
      notify(c.notSaved, { kind: 'error', detail: cashTenderInfo.error });
      return;
    }

    // Credit sales need a named customer, otherwise the debt goes nowhere.
    if (paymentType === 'credit') {
      const hasNew = isAddingNewCustomer && newCustName.trim().length > 0;
      if (!hasNew && !selectedCustomerId) {
        setCreditError(c.errChooseCredit);
        return;
      }
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      let customerObj: Customer | undefined;

      if (paymentType === 'credit') {
        if (isAddingNewCustomer && newCustName.trim()) {
          customerObj = await addCustomer(newCustName.trim(), newCustPhone.trim());
        } else if (selectedCustomerId) {
          customerObj = customers.find((c) => c.id === selectedCustomerId);
        }
        if (!customerObj) {
          setCreditError(c.errCustomerNotFound);
          return;
        }
      }

      const saleItems = cart.map((ci) => ({
        itemId: ci.item.id,
        name: ci.item.name,
        quantity: ci.quantity,
        buyingPrice: ci.item.buyingPrice,
        sellingPrice: ci.item.sellingPrice,
      }));

      const recorded = await recordSale({
        items: saleItems,
        itemsCount: totalItemsCount,
        totalAmount,
        totalCost,
        profit: estimatedProfit,
        missingCostRevenue,
        paymentType,
        cashTendered: paymentType === 'cash' ? (cashTenderInfo.amount ?? totalAmount) : undefined,
        momoOperator: paymentType === 'momo' ? momoOperator : undefined,
        customerId: customerObj?.id,
        customerName: customerObj?.name,
        customerPhone: customerObj?.phone,
        paymentReference: paymentType === 'momo' ? paymentReference.trim() : '',
        note: saleNote.trim(),
      });

      // Show instant receipt confirmation
      setLastCompletedSale({
        total: recorded.totalAmount,
        changeGiven: recorded.changeGiven,
        receiptNumber: recorded.receiptNumber,
        paymentType,
        momoOperator: paymentType === 'momo' ? momoOperator : undefined,
        customerName: customerObj?.name,
      });

      notify(c.saleSaved(formatKwacha(totalAmount)), {
        kind: 'success',
        detail:
          paymentType === 'credit'
            ? c.addedToCredit(customerObj?.name ?? '')
            : paymentType === 'momo'
              ? c.recordedMomo(momoOperator)
              : c.recordedCash,
      });

      // Reset cart immediately
      setCart([]);
      setMobileCheckoutOpen(false);
      setNewCustName('');
      setNewCustPhone('');
      setIsAddingNewCustomer(false);
      setSelectedCustomerId('');
      setCustomerQuery('');
      setPaymentReference('');
      setSaleNote('');
      setCashTendered('');
    } catch (err) {
      // e.g. stock ran out between adding to the cart and saving
      notify(c.notSaved, {
        kind: 'error',
        detail: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  // Reusable Checkout Panel content (used in desktop sidebar AND mobile bottom sheet)
  const renderCheckoutControls = () => (
    <div className="space-y-3">
      {/* Payment Method */}
      <div>
        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
          {c.payQuestion}
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              {
                id: 'cash',
                label: t.paidCash,
                active: 'border-emerald-500 bg-emerald-50 text-emerald-900',
                dot: 'bg-emerald-700',
              },
              {
                id: 'momo',
                label: t.paidMomo,
                active: 'border-sky-500 bg-sky-50 text-sky-900',
                dot: 'bg-sky-700',
              },
              {
                id: 'credit',
                label: t.onCredit,
                active: 'border-amber-500 bg-amber-50 text-amber-900',
                dot: 'bg-amber-600',
              },
            ] as const
          ).map((option) => {
            const selected = paymentType === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  setPaymentType(option.id);
                  setCreditError('');
                }}
                aria-pressed={selected}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-1.5 py-2 text-[11px] font-bold transition-all ${
                  selected
                    ? option.active + ' shadow-[0_4px_18px_rgba(15,23,42,0.035)]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                    selected ? 'border-transparent ' + option.dot : 'border-slate-300 bg-white'
                  }`}
                >
                  {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
          {paymentType === 'cash' && c.cashNow}
          {paymentType === 'momo' &&
            c.momoNote(
              momoOperator === 'mtn'
                ? 'MTN MoMo'
                : momoOperator === 'zamtel'
                  ? 'Zamtel Kwacha'
                  : 'Airtel Money'
            )}
          {paymentType === 'credit' && c.creditNote}
        </p>
        {paymentType === 'cash' && (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <label className="block text-xs font-medium text-slate-700">
              {c.cashGiven}
              <span className="relative mt-1 block">
                <span className="absolute left-3 top-3 text-sm text-slate-500">K</span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-label={c.cashGivenAria}
                  value={cashTendered}
                  onChange={(event) => setCashTendered(sanitizeMoneyInput(event.target.value))}
                  placeholder={totalAmount.toFixed(2)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white py-2 pl-8 pr-3 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </span>
            </label>
            <div className="mt-2 flex items-start justify-between gap-3 text-sm">
              <span className="text-slate-500">{c.changeToReturn}</span>
              <span
                aria-live="polite"
                className={`text-right font-semibold tabular-nums ${cashTenderInfo.error ? 'text-rose-700' : 'text-slate-900'}`}
              >
                {cashTenderInfo.error || formatKwacha(cashTenderInfo.change)}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{c.leaveBlank}</p>
          </div>
        )}
      </div>

      {/* If MoMo is selected: Zambian Operator Selection */}
      {paymentType === 'momo' && (
        <div className="p-2.5 bg-sky-50/80 border border-sky-200 rounded-xl space-y-1.5">
          <span className="text-[11px] font-semibold text-sky-950 block">{c.whichNetwork}</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'airtel', label: 'Airtel', active: 'bg-red-700 border-red-700 text-white' },
                {
                  id: 'mtn',
                  label: 'MTN MoMo',
                  active: 'bg-amber-500 border-amber-500 text-slate-950',
                },
                {
                  id: 'zamtel',
                  label: 'Zamtel',
                  active: 'bg-emerald-700 border-emerald-700 text-white',
                },
              ] as const
            ).map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => setMomoOperator(op.id)}
                aria-pressed={momoOperator === op.id}
                className={`min-h-[40px] py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center border ${
                  momoOperator === op.id
                    ? op.active + ' shadow-[0_4px_18px_rgba(15,23,42,0.035)]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* If On Credit is selected: Customer Selection */}
      {paymentType === 'credit' && (
        <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-950 flex items-center gap-1">
              <UserRound className="w-3.5 h-3.5" />
              {c.whoCredit}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsAddingNewCustomer(!isAddingNewCustomer);
                setCreditError('');
              }}
              className="text-[11px] text-amber-900 font-bold hover:underline flex items-center space-x-1 shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{isAddingNewCustomer ? c.pickExisting : c.newCustomer}</span>
            </button>
          </div>

          {isAddingNewCustomer ? (
            <div className="space-y-2">
              <input
                type="text"
                placeholder={c.custNamePh}
                value={newCustName}
                onChange={(e) => {
                  setNewCustName(e.target.value);
                  setCreditError('');
                }}
                autoComplete="off"
                className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
              <input
                type="tel"
                inputMode="tel"
                placeholder={c.custPhonePh}
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(sanitizePhoneInput(e.target.value))}
                autoComplete="off"
                className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600 font-mono"
              />

              {(() => {
                const typed = newCustName.trim().toLowerCase();
                const existing = typed
                  ? customers.find((c) => c.name.trim().toLowerCase() === typed)
                  : undefined;
                if (!existing) return null;
                return (
                  <div className="bg-white border border-amber-300 rounded-lg p-2 text-[11px] text-amber-900 leading-snug">
                    <strong>{existing.name}</strong> {c.alreadyInBook}
                    {existing.totalOwed > 0 ? c.andOwes(formatKwacha(existing.totalOwed)) : ''}
                    {c.addToSameAccount}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomerId(existing.id);
                        setIsAddingNewCustomer(false);
                        setNewCustName('');
                        setNewCustPhone('');
                        setCreditError('');
                      }}
                      className="mt-1.5 block w-full bg-amber-800 hover:bg-amber-900 text-white font-bold text-[11px] py-1.5 rounded-md"
                    >
                      {c.useName(existing.name)}
                    </button>
                  </div>
                );
              })()}
            </div>
          ) : customers.length === 0 ? (
            <p className="text-[11px] text-amber-900 bg-white border border-amber-200 rounded-lg p-2.5 leading-snug">
              {c.noCreditCustomers}
            </p>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={customerQuery}
                  onChange={(e) => setCustomerQuery(e.target.value)}
                  placeholder={c.searchCustomer}
                  className="w-full bg-white border border-amber-300 rounded-lg pl-8 pr-2 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>
              <div className="max-h-40 overflow-y-auto bg-white border border-amber-200 rounded-lg divide-y divide-amber-50">
                {customers
                  .filter((c) => {
                    const q = customerQuery.trim().toLowerCase();
                    return !q || c.name.toLowerCase().includes(q) || (c.phone || '').includes(q);
                  })
                  .sort((a, b) => b.totalOwed - a.totalOwed)
                  .map((customer) => {
                    const isPicked = selectedCustomerId === customer.id;
                    return (
                      <button
                        key={customer.id}
                        type="button"
                        onClick={() => {
                          setSelectedCustomerId(customer.id);
                          setCreditError('');
                        }}
                        aria-pressed={isPicked}
                        className={`w-full flex items-center justify-between px-2.5 py-2 text-left transition-colors ${
                          isPicked ? 'bg-amber-100' : 'hover:bg-amber-50'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-slate-900 truncate">
                            {customer.name}
                          </span>
                          {customer.phone && (
                            <span className="block text-[10px] text-slate-500 font-mono">
                              {customer.phone}
                            </span>
                          )}
                        </span>
                        <span
                          className={`text-[11px] font-bold tabular-nums shrink-0 ${customer.totalOwed > 0 ? 'text-amber-900' : 'text-emerald-700'}`}
                        >
                          {customer.totalOwed > 0
                            ? c.owes(formatKwachaCompact(customer.totalOwed))
                            : c.cleared}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {creditError && (
            <p className="text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{creditError}</span>
            </p>
          )}
        </div>
      )}

      <details className="rounded-xl border border-slate-200 bg-slate-50 px-3">
        <summary className="min-h-[40px] cursor-pointer py-3 text-xs font-bold text-slate-600">
          {c.moreDetails}
        </summary>
        <div className="space-y-3 pb-3">
          {paymentType === 'momo' && (
            <label className="block text-[11px] font-bold text-slate-600">
              {c.momoRefLabel}
              <input
                value={paymentReference}
                maxLength={80}
                onChange={(e) => setPaymentReference(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                placeholder={c.momoRefPh}
              />
            </label>
          )}
          <label className="block text-[11px] font-bold text-slate-600">
            {c.saleNoteLabel}
            <input
              value={saleNote}
              maxLength={200}
              onChange={(e) => setSaleNote(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              placeholder={c.saleNotePh}
            />
          </label>
        </div>
      </details>

      {/* Save Sale Primary CTA */}
      <button
        onClick={handleSaveSale}
        disabled={isSaving || cart.length === 0}
        className="w-full min-h-[52px] bg-emerald-800 hover:bg-emerald-900 active:scale-[0.99] text-white py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-between shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span className="flex items-center space-x-2">
          <Receipt className="w-4 h-4" />
          <span>{isSaving ? c.savingSale : t.completeSale}</span>
        </span>
        <span className="text-base font-extrabold tracking-tight tabular-nums">
          {formatKwacha(totalAmount)}
        </span>
      </button>
      <p className="text-[10px] text-slate-500 text-center -mt-1">
        {cart.length === 0
          ? c.addItemToStart
          : paymentType === 'credit' && !selectedCustomerId && !newCustName.trim()
            ? c.chooseCredit
            : c.offlineNote}
      </p>
    </div>
  );

  return (
    <div className="w-full space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
          {c.title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{c.subtitle}</p>
      </div>
      {/* Top Warning Banner if the shop is suspended by the platform owner */}
      {isShopDeactivated && (
        <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-950 flex items-start space-x-2.5 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
          <Lock className="w-5 h-5 text-rose-600 shrink-0" />
          <div className="text-xs">
            <p className="font-bold">{c.deactivatedTitle}</p>
            <p className="text-rose-700">{c.deactivatedBody}</p>
          </div>
        </div>
      )}

      {/* Top Warning Banner if subscription expired */}
      {!isShopDeactivated && !subscription.canRecordSales && (
        <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-950 flex items-center justify-between shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
          <div className="flex items-center space-x-2.5">
            <Lock className="w-5 h-5 text-rose-600 shrink-0" />
            <div className="text-xs">
              <p className="font-bold">{t.planExpired}</p>
              <p className="text-rose-700">{t.planExpiredNotice}</p>
            </div>
          </div>
          <button
            onClick={onOpenPlan}
            className="shrink-0 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
          >
            {t.payNow}
          </button>
        </div>
      )}

      <details className="mb-4 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 px-3 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
        <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 py-2 text-sm font-bold text-slate-700">
          <span>{c.todaySummary}</span>
          <span className="text-xs font-semibold text-slate-500">
            {c.salesLine(formatKwacha(today.total))}
          </span>
        </summary>
        <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-4">
          <div className="rounded-xl border border-emerald-100 bg-white px-3 py-2 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {c.todayCol}
            </span>
            <p className="text-sm font-black text-slate-900 tabular-nums leading-tight">
              {formatKwacha(today.total)}
            </p>
            <span className="text-[10px] text-slate-500">{c.salesCount(today.count)}</span>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-white px-3 py-2 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {c.cashMomo}
            </span>
            <p className="text-sm font-black text-emerald-800 tabular-nums leading-tight">
              {formatKwacha(today.cash)}
            </p>
            <span className="text-[10px] text-slate-500">{c.receivedNote}</span>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-white px-3 py-2 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {c.creditCol}
            </span>
            <p className="text-sm font-black text-amber-800 tabular-nums leading-tight">
              {formatKwacha(today.credit)}
            </p>
            <span className="text-[10px] text-slate-500">{c.newCredit}</span>
          </div>
          <div className="rounded-xl border border-emerald-800 bg-emerald-900 px-3 py-2 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              {c.profitCol}
            </span>
            <p className="text-sm font-black text-white tabular-nums leading-tight">
              {formatKwacha(today.profit)}
            </p>
            <span className="text-[10px] text-emerald-200">
              {today.missingCostRevenue > 0 ? c.excludesUnknown : c.todayCol}
            </span>
          </div>
        </div>
      </details>

      {/* Responsive Grid: Left side catalog, Right side sticky receipt on desktop */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-start">
        {/* Left Column: Search & Catalog */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          {/* Search Header */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchQuery('');
                }}
                placeholder={c.searchPlaceholder}
                autoComplete="off"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-16 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    searchRef.current?.focus();
                  }}
                  className="absolute right-2.5 top-2 text-xs font-bold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md px-2 py-1"
                >
                  {c.clear}
                </button>
              )}
            </div>
          </div>

          {/* Catalog Section Header */}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-600 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
              <span>{t.pickItems}</span>
            </div>
            <span className="text-xs text-slate-400 font-medium">
              {c.itemCount(sortedItems.length)}
            </span>
          </div>

          {/* Products Grid */}
          {items.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center my-2">
              <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-2.5" />
              <p className="font-bold text-slate-800 text-sm mb-1">{t.noItemsYet}</p>
              <p className="text-xs text-slate-500 mb-4">{t.noItemsYetHint}</p>
              <button
                onClick={onGoToStock}
                className="bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors cursor-pointer"
              >
                {t.addItem}
              </button>
            </div>
          ) : sortedItems.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center my-2">
              <Search className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="font-bold text-slate-800 text-sm mb-1">
                {c.nothingMatches(searchQuery.trim())}
              </p>
              <p className="text-xs text-slate-500 mb-4">{c.stockBookNote(items.length)}</p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  searchRef.current?.focus();
                }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                {c.showAll}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {sortedItems.map((item) => {
                const inCart = cart.find((ci) => ci.item.id === item.id);
                const isLowStock = item.quantity <= item.lowStockThreshold;
                const isOutOfStock = item.quantity === 0;

                const visual = productVisual(item.name, item.id);

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={isOutOfStock ? -1 : 0}
                    aria-label={`Add ${item.name} to cart`}
                    aria-disabled={isOutOfStock}
                    onClick={() => !isOutOfStock && addToCart(item)}
                    onKeyDown={(event) => {
                      if (!isOutOfStock && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault();
                        addToCart(item);
                      }
                    }}
                    className={`relative flex min-h-[132px] flex-col justify-between rounded-2xl border p-3 text-left transition-all select-none focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                      isOutOfStock
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                        : inCart
                          ? 'border-emerald-500 bg-emerald-50/70 shadow-sm ring-2 ring-emerald-500/15'
                          : 'cursor-pointer border-slate-200/90 bg-white shadow-[0_4px_18px_rgba(15,23,42,0.035)] hover:border-emerald-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-[0_4px_18px_rgba(15,23,42,0.035)]"
                          style={{ backgroundColor: visual.color }}
                          aria-hidden="true"
                        >
                          {visual.letter}
                        </span>
                        {inCart && (
                          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-800 px-1.5 text-[11px] font-extrabold tabular-nums text-white">
                            {inCart.quantity}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 line-clamp-2 text-sm font-bold leading-snug text-slate-900">
                        {item.name}
                      </h3>
                      {item.category && (
                        <p className="mt-0.5 truncate text-[10px] font-semibold text-emerald-800">
                          {entryCategoryLabel(entryCopy, item.category)}
                        </p>
                      )}
                      <div className="mt-0.5 flex items-center">
                        {isOutOfStock ? (
                          <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                            {t.outOfStock}
                          </span>
                        ) : isLowStock ? (
                          <span className="flex items-center space-x-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            <AlertTriangle className="h-2.5 w-2.5 text-amber-700" />
                            <span>{c.lowLeft(item.quantity)}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-500">
                            {item.quantity} {t.stockLeft}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                      <span className="text-base font-extrabold tracking-tight text-emerald-900 tabular-nums">
                        {formatKwachaCompact(item.sellingPrice)}
                      </span>

                      {inCart ? (
                        <div
                          className="flex items-center space-x-1 rounded-lg bg-emerald-800 p-0.5 text-white"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="flex h-6 w-6 items-center justify-center rounded hover:bg-emerald-900 active:scale-95"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[18px] px-1 text-center text-xs font-extrabold tabular-nums">
                            {inCart.quantity}
                          </span>
                          <button
                            onClick={() => addToCart(item)}
                            className="flex h-6 w-6 items-center justify-center rounded hover:bg-emerald-900 active:scale-95"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800">
                          <Plus className="h-4 w-4 font-bold" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column (Desktop): Sticky Current Order Panel */}
        <div className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-16">
          <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Receipt className="w-4 h-4 text-emerald-800" />
                <h2 className="font-bold text-sm text-slate-900">{c.currentSale}</h2>
                {cart.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    {c.badgeItems(totalItemsCount)}
                  </span>
                )}
              </div>
              {cart.length > 0 && (
                <button
                  onClick={() => setShowClearConfirm(true)}
                  className="text-xs text-slate-400 hover:text-rose-600 flex items-center space-x-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.clearCart}</span>
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <ShoppingBag className="w-10 h-10 mx-auto mb-2 opacity-40 text-slate-400" />
                <p className="text-xs font-semibold text-slate-600">{c.cartEmpty}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{c.cartEmptyHint}</p>
              </div>
            ) : (
              <>
                {/* Itemized Cart List */}
                <div className="max-h-56 overflow-y-auto space-y-2 pr-1 divide-y divide-slate-100">
                  {cart.map((ci) => (
                    <div
                      key={ci.item.id}
                      className="pt-2 first:pt-0 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <p className="font-semibold text-slate-900 truncate">{ci.item.name}</p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {c.each(formatKwacha(ci.item.sellingPrice))}
                        </p>
                        {(ci.item.category ||
                          entryDetailsEntries(entryCopy, entryConfig, ci.item.details).length >
                            0) && (
                          <p className="mt-0.5 truncate text-[10px] text-slate-500">
                            {[
                              entryCategoryLabel(entryCopy, ci.item.category),
                              ...entryDetailsEntries(entryCopy, entryConfig, ci.item.details).map(
                                (entry) => `${entry.label}: ${entry.value}`
                              ),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>

                      {/* Stepper */}
                      <div className="flex items-center space-x-1 shrink-0 mr-3">
                        <button
                          onClick={() => removeFromCart(ci.item.id)}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold"
                        >
                          -
                        </button>
                        <span className="font-bold px-1 text-center min-w-[20px] tabular-nums">
                          {ci.quantity}
                        </span>
                        <button
                          onClick={() => addToCart(ci.item)}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold"
                        >
                          +
                        </button>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-bold text-slate-900 tabular-nums">
                          {formatKwacha(ci.item.sellingPrice * ci.quantity)}
                        </p>
                        <button
                          onClick={() => deleteFromCart(ci.item.id)}
                          className="text-[10px] text-slate-400 hover:text-rose-600"
                        >
                          {c.remove}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bill Summary */}
                <div className="pt-3 border-t border-slate-100 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>{c.subtotal}</span>
                    <span className="tabular-nums font-medium">{formatKwacha(totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>{missingCostRevenue > 0 ? c.profitKnownCosts : c.profitOnSale}</span>
                    <span className="tabular-nums text-emerald-700 font-semibold">
                      {formatKwacha(estimatedProfit)}
                    </span>
                  </div>
                  {missingCostRevenue > 0 && (
                    <p className="text-[11px] text-amber-800">
                      {c.profitExcludes(formatKwacha(missingCostRevenue))}
                    </p>
                  )}
                  <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-100">
                    <span>{c.totalDue}</span>
                    <span className="tabular-nums text-emerald-900 text-base">
                      {formatKwacha(totalAmount)}
                    </span>
                  </div>
                </div>

                {/* Checkout Controls */}
                {renderCheckoutControls()}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile-Only Drawer / Bottom Sheet when cart has items */}
      <div className="lg:hidden">
        {cart.length > 0 && (
          <div className="fixed bottom-16 left-0 right-0 z-30 mx-auto max-h-[72vh] max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border-t border-slate-200 bg-white px-4 pt-3 pb-4 shadow-[0_-10px_30px_rgba(15,23,42,0.16)]">
            <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-200" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex shrink-0 items-center gap-2">
                <span className="whitespace-nowrap bg-emerald-100 text-emerald-800 text-xs font-extrabold px-2 py-0.5 rounded-md">
                  {c.itemCount(totalItemsCount)}
                </span>
                <span className="whitespace-nowrap text-xs font-extrabold text-slate-900 tabular-nums">
                  {formatKwacha(totalAmount)}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                <button
                  onClick={() => setMobileCheckoutOpen(!mobileCheckoutOpen)}
                  aria-expanded={mobileCheckoutOpen}
                  aria-controls="mobile-checkout"
                  className={`min-h-[44px] whitespace-nowrap rounded-xl px-3 text-xs font-bold ${
                    mobileCheckoutOpen
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-emerald-800 text-white shadow-sm'
                  }`}
                >
                  {mobileCheckoutOpen ? c.addItemsBtn : c.reviewSale}
                </button>
                {mobileCheckoutOpen && (
                  <button
                    onClick={() => setShowClearConfirm(true)}
                    className="min-h-[40px] text-xs text-slate-500 hover:text-rose-600 flex items-center space-x-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.clearCart}</span>
                  </button>
                )}
              </div>
            </div>
            {mobileCheckoutOpen && (
              <div id="mobile-checkout" className="pt-2 border-t border-slate-100">
                <div className="flex overflow-x-auto space-x-2 pb-2 mb-2 no-scrollbar">
                  {cart.map((ci) => (
                    <div
                      key={ci.item.id}
                      className="shrink-0 bg-slate-100 border border-slate-200 text-slate-800 rounded-lg px-2 text-xs flex items-center gap-1"
                    >
                      <span className="font-semibold truncate max-w-[110px]">{ci.item.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(ci.item.id)}
                        aria-label={`Decrease ${ci.item.name} quantity`}
                        className="w-9 h-9 flex items-center justify-center text-slate-600"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-emerald-800 font-bold tabular-nums">{ci.quantity}</span>
                      <button
                        type="button"
                        onClick={() => addToCart(ci.item)}
                        aria-label={`Increase ${ci.item.name} quantity`}
                        className="w-9 h-9 flex items-center justify-center text-emerald-800"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFromCart(ci.item.id)}
                        aria-label={`Remove ${ci.item.name} from sale`}
                        className="w-9 h-9 flex items-center justify-center text-slate-500 text-base font-bold"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                {renderCheckoutControls()}
              </div>
            )}
          </div>
        )}
      </div>

      {showClearConfirm && (
        <ConfirmDialog
          title={c.clearSaleTitle}
          description={
            <>
              <p>{c.clearSaleBody(totalItemsCount)}</p>
              <p className="font-semibold text-slate-700">
                {items.length > 0 ? c.clearSaleNote : ''}
              </p>
            </>
          }
          confirmLabel={c.clearSaleConfirm}
          onCancel={() => setShowClearConfirm(false)}
          onConfirm={() => {
            setCart([]);
            setMobileCheckoutOpen(false);
            setShowClearConfirm(false);
          }}
        />
      )}

      {/* Sale Success Modal Toast */}
      {lastCompletedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="text-xl font-black tracking-tight text-slate-900">{c.saleRecorded}</h3>
            {lastCompletedSale.receiptNumber && (
              <p className="mt-1 text-[10px] text-slate-500 break-all">
                {c.receiptNo(lastCompletedSale.receiptNumber)}
              </p>
            )}
            <p className="my-1.5 text-4xl font-black tabular-nums text-emerald-800">
              {formatKwacha(lastCompletedSale.total)}
            </p>
            <p className="text-xs text-slate-500 mb-2">
              {lastCompletedSale.paymentType === 'cash'
                ? c.paidInCash
                : lastCompletedSale.paymentType === 'momo'
                  ? c.momoReceived(lastCompletedSale.momoOperator?.toUpperCase() ?? '')
                  : c.creditFor(lastCompletedSale.customerName || 'customer')}
            </p>
            {lastCompletedSale.paymentType === 'cash' &&
              (lastCompletedSale.changeGiven ?? 0) > 0 && (
                <p className="mb-4 text-sm font-semibold text-slate-800">
                  {c.changeReturned(formatKwacha(lastCompletedSale.changeGiven!))}
                </p>
              )}

            <button
              onClick={() => setLastCompletedSale(null)}
              className="min-h-[48px] w-full cursor-pointer rounded-xl bg-emerald-800 py-3.5 text-sm font-bold text-white transition-colors hover:bg-emerald-900"
            >
              {c.continueSelling}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
