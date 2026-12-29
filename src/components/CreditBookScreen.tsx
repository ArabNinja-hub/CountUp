import React, { useState, useMemo, useRef } from 'react';
import { useShop } from '../context/ShopContext';
import {
  BookUser,
  Send,
  MessageSquare,
  CheckCircle2,
  X,
  Phone,
  Copy,
  ExternalLink,
  Search,
  UserPlus,
  Receipt,
} from 'lucide-react';
import { Customer } from '../types';
import { useToast } from './Toast';
import {
  formatKwacha,
  formatKwachaCompact,
  sanitizeMoneyInput,
  sanitizePhoneInput,
} from '../utils/format';
import { customerStatement } from '../utils/ledger';
import { parseKwachaToNgwee } from '../utils/money';
import { CustomerEditor } from './CustomerEditor';
import { customerInitials } from '../utils/productVisual';

export const CreditBookScreen: React.FC = () => {
  const {
    customers,
    sales,
    creditPayments,
    addCustomer,
    recordCreditPayment,
    t,
    shop,
    language,
    subscription,
  } = useShop();
  const readOnly = subscription ? subscription.canRecordSales === false : false;
  const { notify } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [customerError, setCustomerError] = useState('');
  const [isCustomerSaving, setIsCustomerSaving] = useState(false);
  const customerSavingRef = useRef(false);

  // Payment recording state
  const [paymentModalCustomer, setPaymentModalCustomer] = useState<Customer | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'momo'>('cash');
  const [paymentError, setPaymentError] = useState('');
  const [isPaymentSaving, setIsPaymentSaving] = useState(false);
  const paymentSavingRef = useRef(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // WhatsApp Reminder modal state
  const [reminderCustomer, setReminderCustomer] = useState<Customer | null>(null);
  const [customReminderText, setCustomReminderText] = useState('');
  const [copiedToast, setCopiedToast] = useState(false);

  // Selected customer for detailed ledger
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const customerDetailsRef = useRef<HTMLDivElement>(null);
  const selectCustomer = (id: string) => {
    setSelectedCustomerId(id);
    if (window.innerWidth < 1024) {
      window.requestAnimationFrame(() =>
        customerDetailsRef.current?.scrollIntoView?.({ block: 'start' })
      );
    }
  };

  // Total credit owed across all customers
  const totalMoneyOwed = useMemo(() => {
    return customers.reduce((sum, c) => sum + Math.max(0, c.totalOwed), 0);
  }, [customers]);
  const owingCustomerCount = customers.filter((customer) => customer.totalOwed > 0).length;

  const sortedCustomers = useMemo(() => {
    let result = [...customers];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) => c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q))
      );
    }
    // Customers with debt come first, sorted highest debt first
    return result.sort((a, b) => b.totalOwed - a.totalOwed);
  }, [customers, searchQuery]);

  const activeCustomer = useMemo(() => {
    if (selectedCustomerId) {
      return customers.find((c) => c.id === selectedCustomerId) || null;
    }
    return sortedCustomers[0] || null;
  }, [customers, selectedCustomerId, sortedCustomers]);

  // Generate polite pre-written WhatsApp message based on current language
  const getPrewrittenReminder = (customer: Customer): string => {
    const shopName = shop?.name || 'our shop';
    const amountStr = `K ${customer.totalOwed.toFixed(2)}`;

    if (language === 'bem') {
      return `Muli shani ba ${customer.name}, nine ba ${shopName}. Tusanshisheko ukumwibukishako pamakongole ya ${amountStr}. Nga kuli ifili bwino kuti mwatulipilako lelo. Natotela sana pakutushitako!`;
    } else if (language === 'nya') {
      return `Muli bwanji ba ${customer.name}, ndine a ${shopName}. Tikukukumbusani mwaulemu za ngawa yanu ya ${amountStr}. Ngati zingatheke mutithandizeko polipira lero. Zikomo kwambiri pogula pa shopu yathu!`;
    } else {
      return `Muli bwanji ${customer.name}, this is ${shopName}. Just a polite reminder that your credit balance is ${amountStr}. Whenever you are ready, please pass by to clear your account. Thank you for supporting our shop!`;
    }
  };

  // Open reminder modal
  const handleOpenReminder = (customer: Customer) => {
    setReminderCustomer(customer);
    setCustomReminderText(getPrewrittenReminder(customer));
  };

  // Launch WhatsApp
  const handleSendWhatsApp = () => {
    if (!reminderCustomer) return;
    const cleanPhone = reminderCustomer.phone ? reminderCustomer.phone.replace(/\D/g, '') : '';
    let formattedPhone = cleanPhone;
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '260' + formattedPhone.slice(1);
    } else if (!formattedPhone.startsWith('260') && formattedPhone.length === 9) {
      formattedPhone = '260' + formattedPhone;
    }

    const encodedText = encodeURIComponent(customReminderText);
    const url = formattedPhone
      ? `https://wa.me/${formattedPhone}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyReminder = async () => {
    try {
      if (!navigator.clipboard)
        throw new Error('Clipboard access is not available on this device.');
      await navigator.clipboard.writeText(customReminderText);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2500);
    } catch (err) {
      notify('Could not copy the reminder', {
        kind: 'error',
        detail: err instanceof Error ? err.message : 'Please copy the text manually.',
      });
    }
  };

  // Save new customer
  const handleAddCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !newCustName.trim() || customerSavingRef.current) return;
    customerSavingRef.current = true;
    setIsCustomerSaving(true);
    setCustomerError('');
    try {
      const newCust = await addCustomer(newCustName.trim(), newCustPhone.trim() || undefined);
      notify(`${newCust.name} added to your credit book`, {
        kind: 'success',
        detail: newCust.phone
          ? 'You can send WhatsApp reminders from their statement.'
          : 'Add a phone number later to send WhatsApp reminders.',
      });
      setNewCustName('');
      setNewCustPhone('');
      setIsAddCustomerOpen(false);
      setSelectedCustomerId(newCust.id);
    } catch (err) {
      setCustomerError(err instanceof Error ? err.message : 'Could not save that customer.');
    } finally {
      customerSavingRef.current = false;
      setIsCustomerSaving(false);
    }
  };

  // Record payment submit — validates against the real balance and tells the
  // shopkeeper exactly what is left afterwards.
  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !paymentModalCustomer || paymentSavingRef.current) return;
    setPaymentError('');

    let amount: number;
    try {
      amount = parseKwachaToNgwee(paymentAmount) / 100;
    } catch {
      setPaymentError('Enter a valid amount with at most two decimal places.');
      return;
    }
    if (amount > paymentModalCustomer.totalOwed) {
      setPaymentError(
        `${paymentModalCustomer.name} owes ${formatKwacha(paymentModalCustomer.totalOwed)}. Enter that amount or less.`
      );
      return;
    }

    paymentSavingRef.current = true;
    setIsPaymentSaving(true);
    try {
      const { applied, remaining } = await recordCreditPayment(
        paymentModalCustomer.id,
        amount,
        paymentNote.trim() || undefined,
        paymentMethod
      );
      notify(`Payment recorded — ${formatKwacha(applied)}`, {
        kind: 'success',
        detail:
          remaining > 0
            ? `${paymentModalCustomer.name} still owes ${formatKwacha(remaining)}`
            : `${paymentModalCustomer.name}'s account is now cleared`,
      });
      setPaymentModalCustomer(null);
      setPaymentAmount('');
      setPaymentNote('');
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Could not save that payment.');
    } finally {
      paymentSavingRef.current = false;
      setIsPaymentSaving(false);
    }
  };

  // Running balances are computed from the same sales and repayment ledger used in reports.
  const getCustomerTransactions = (customerId: string) =>
    customerStatement(customerId, sales, creditPayments);

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Credit book
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            Track balances, credit sales and repayments.
          </p>
        </div>
        {!readOnly && (
          <button
            onClick={() => {
              setCustomerError('');
              setIsAddCustomerOpen(true);
            }}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white shadow-[0_5px_14px_rgba(6,78,59,0.16)] transition-colors hover:bg-emerald-900"
          >
            <UserPlus className="h-4 w-4" />
            <span>{t.newCustomer.replace(/^\+\s*/, '')}</span>
          </button>
        )}
      </div>

      {/* Total owed summary */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-100 bg-gradient-to-r from-white to-amber-50/60 p-5 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
        <div className="absolute inset-y-0 left-0 w-1.5 bg-amber-600" aria-hidden="true" />
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 pl-1.5">
          <div>
            <p className="text-xs font-semibold text-slate-600">{t.totalCreditOwed}</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight text-slate-950">
              {formatKwacha(totalMoneyOwed)}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-bold text-amber-700">
              {owingCustomerCount}{' '}
              {owingCustomerCount === 1 ? 'customer owes' : 'customers owe you'}
            </p>
            <p className="text-[11px] font-medium text-slate-500">
              {customers.filter((customer) => customer.totalOwed === 0).length} cleared
            </p>
          </div>
        </div>
      </div>

      {/* Main Responsive Grid: Left customer list, Right detailed customer ledger statement */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-start">
        {/* Left Column: Customer Search & List */}
        <div className="lg:col-span-6 xl:col-span-5 space-y-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer by name or phone..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-xs font-bold text-slate-400 hover:text-slate-600"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {sortedCustomers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
              <BookUser className="mx-auto mb-2 h-12 w-12 text-slate-300" />
              <p className="text-sm font-bold text-slate-800">No customers found</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Add customers when recording credit sales
              </p>
              {!readOnly && (
                <button
                  onClick={() => {
                    setCustomerError('');
                    setIsAddCustomerOpen(true);
                  }}
                  className="mt-3 rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white shadow-[0_4px_18px_rgba(15,23,42,0.035)] hover:bg-emerald-900"
                >
                  {t.newCustomer}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedCustomers.map((customer) => {
                const owesMoney = customer.totalOwed > 0;
                const isSelected = activeCustomer?.id === customer.id;
                const initials = customerInitials(customer.name);

                return (
                  <div
                    key={customer.id}
                    className={`rounded-2xl border bg-white p-3.5 shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-all ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/15'
                        : 'border-slate-200/90'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => selectCustomer(customer.id)}
                        aria-pressed={isSelected}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                            owesMoney
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                          aria-hidden="true"
                        >
                          {initials}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="truncate text-sm font-bold text-slate-900">
                              {customer.name}
                            </span>
                            {owesMoney ? (
                              <span className="rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                                Owes
                              </span>
                            ) : (
                              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                Cleared
                              </span>
                            )}
                          </span>
                          {customer.phone && (
                            <span className="mt-1 flex items-center gap-1 font-mono text-[11px] text-slate-500">
                              <Phone className="h-3 w-3 text-slate-400" />
                              <span>{customer.phone}</span>
                            </span>
                          )}
                          <span className="mt-1 block text-[11px] font-semibold text-emerald-700">
                            View details
                          </span>
                        </span>
                      </button>

                      <div className="shrink-0 text-right">
                        <span
                          className={`block text-base font-extrabold tabular-nums ${
                            owesMoney ? 'text-amber-700' : 'text-slate-400'
                          }`}
                        >
                          {formatKwacha(customer.totalOwed)}
                        </span>
                        <span
                          className={`mt-0.5 block text-[10.5px] font-semibold ${
                            owesMoney ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {owesMoney ? 'owes you' : 'cleared'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2">
                      {owesMoney && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenReminder(customer);
                          }}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100"
                          title="Send WhatsApp Reminder"
                          aria-label={`Send ${customer.name} a WhatsApp reminder`}
                        >
                          <MessageSquare className="h-4 w-4" />
                        </button>
                      )}
                      {!readOnly && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPaymentModalCustomer(customer);
                            setPaymentAmount('');
                            setPaymentNote('');
                            setPaymentMethod('cash');
                            setPaymentError('');
                          }}
                          aria-label={`Record payment from ${customer.name}`}
                          className="min-h-[40px] rounded-xl bg-emerald-100 px-3 text-[11px] font-bold text-emerald-800 transition-colors hover:bg-emerald-200"
                        >
                          Record payment
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Customer Detailed Ledger Statement */}
        <div
          ref={customerDetailsRef}
          className="mt-4 scroll-mt-24 lg:mt-0 lg:col-span-6 xl:col-span-7"
        >
          {activeCustomer ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.035)] space-y-4 sm:p-5">
              {/* Customer Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                <div>
                  <h3 className="text-lg font-extrabold tracking-tight text-slate-950">
                    {activeCustomer.name}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono flex items-center space-x-1">
                    <Phone className="w-3 h-3 text-slate-400" />
                    <span>{activeCustomer.phone || 'No phone number saved'}</span>
                  </p>
                  {activeCustomer.notes && (
                    <p className="text-xs text-slate-500 mt-1">{activeCustomer.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!readOnly && (
                    <button
                      onClick={() => setEditingCustomer(activeCustomer)}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200"
                    >
                      Edit customer
                    </button>
                  )}
                  {activeCustomer.totalOwed > 0 && (
                    <button
                      onClick={() => handleOpenReminder(activeCustomer)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-900 hover:bg-emerald-200 flex items-center space-x-1.5 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{t.sendReminder}</span>
                    </button>
                  )}

                  {!readOnly && (
                    <button
                      onClick={() => {
                        setPaymentModalCustomer(activeCustomer);
                        setPaymentAmount('');
                        setPaymentNote('');
                        setPaymentMethod('cash');
                        setPaymentError('');
                      }}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-800 hover:bg-emerald-900 text-white flex items-center space-x-1.5 shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.recordPayment}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Balance Card */}
              <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Current Balance Due
                  </span>
                  <p className="text-2xl font-black text-amber-950 tabular-nums">
                    {formatKwacha(activeCustomer.totalOwed)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Status</span>
                  <span
                    className={`text-xs font-bold ${activeCustomer.totalOwed > 0 ? 'text-amber-800' : 'text-emerald-700'}`}
                  >
                    {activeCustomer.totalOwed > 0 ? 'Outstanding Debt' : 'Fully Paid Up'}
                  </span>
                </div>
              </div>

              {/* Transaction Ledger List */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center space-x-1">
                  <Receipt className="w-3.5 h-3.5 text-slate-400" />
                  <span>Statement History</span>
                </h4>

                {getCustomerTransactions(activeCustomer.id).length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    No transactions recorded for this customer yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
                    {getCustomerTransactions(activeCustomer.id).map((tx) => (
                      <div key={tx.id} className="py-2.5 flex items-start justify-between text-xs">
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                tx.type === 'sale'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {tx.type === 'sale' ? 'Bought on Credit' : 'Payment Received'}
                            </span>
                            <span className="text-slate-400 text-[11px]">
                              {new Date(tx.date).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-1">{tx.details}</p>
                          <p className="text-slate-400 mt-0.5">
                            Balance after: {formatKwacha(tx.runningBalance)}
                          </p>
                        </div>
                        <span
                          className={`font-black tabular-nums ${
                            tx.type === 'sale' ? 'text-amber-900' : 'text-emerald-800'
                          }`}
                        >
                          {tx.type === 'sale'
                            ? `+${formatKwacha(tx.amount)}`
                            : `-${formatKwacha(tx.amount)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center text-slate-400">
              Select a customer to view their complete credit statement.
            </div>
          )}
        </div>
      </div>

      {editingCustomer && !readOnly && (
        <CustomerEditor customer={editingCustomer} onClose={() => setEditingCustomer(null)} />
      )}

      {/* Record Payment Modal */}
      {paymentModalCustomer && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
                {t.recordPayment}
              </h3>
              <button
                onClick={() => setPaymentModalCustomer(null)}
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-3 p-3 bg-amber-50 rounded-xl border border-amber-200">
              <p className="text-xs text-amber-900 font-bold">{paymentModalCustomer.name}</p>
              <p className="text-sm font-black text-amber-950 tabular-nums">
                Current debt: {formatKwacha(paymentModalCustomer.totalOwed)}
              </p>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Amount received (K) *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentAmount(String(paymentModalCustomer.totalOwed));
                      setPaymentError('');
                    }}
                    className="text-[10px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md px-1.5 py-0.5"
                  >
                    Full balance
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  autoFocus
                  required
                  placeholder={`e.g. ${paymentModalCustomer.totalOwed}`}
                  value={paymentAmount}
                  onChange={(e) => {
                    setPaymentAmount(sanitizeMoneyInput(e.target.value));
                    setPaymentError('');
                  }}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white font-mono"
                />
                {(() => {
                  const typed = parseFloat(paymentAmount);
                  if (!Number.isFinite(typed) || typed <= 0) return null;
                  const left = Math.max(
                    0,
                    Number((paymentModalCustomer.totalOwed - typed).toFixed(2))
                  );
                  return (
                    <p className="text-[11px] mt-1 font-semibold text-slate-600">
                      After this payment:{' '}
                      <span className={left > 0 ? 'text-amber-800' : 'text-emerald-700'}>
                        {left > 0 ? `${formatKwacha(left)} still owed` : 'account cleared'}
                      </span>
                    </p>
                  );
                })()}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  How did they pay?
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {(
                    [
                      ['cash', 'Cash'],
                      ['momo', 'Mobile Money'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPaymentMethod(value)}
                      aria-pressed={paymentMethod === value}
                      className={`min-h-[40px] text-xs font-bold rounded-lg px-3 border ${paymentMethod === value ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white text-slate-600 border-slate-200'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Paid cash at kiosk"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                />
              </div>

              {paymentError && (
                <p className="text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                  {paymentError}
                </p>
              )}

              <div className="pt-2 flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentModalCustomer(null);
                    setPaymentAmount('');
                    setPaymentNote('');
                    setPaymentError('');
                  }}
                  disabled={isPaymentSaving}
                  className="flex-1 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 rounded-xl transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPaymentSaving}
                  className="flex-1 min-h-[44px] bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs py-2.5 rounded-xl shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors disabled:opacity-50"
                >
                  {isPaymentSaving ? 'Saving…' : 'Save payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp Reminder Modal */}
      {reminderCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">
                    WhatsApp Credit Reminder
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    For {reminderCustomer.name} ({formatKwachaCompact(reminderCustomer.totalOwed)}{' '}
                    owed)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setReminderCustomer(null)}
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-3">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Polite Message (You can edit before sending):
              </label>
              <textarea
                rows={4}
                value={customReminderText}
                onChange={(e) => setCustomReminderText(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white leading-relaxed"
              />
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleCopyReminder}
                className="min-h-[44px] px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center space-x-1 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedToast ? 'Copied!' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="flex-1 min-h-[44px] bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs py-2.5 rounded-xl flex items-center justify-center space-x-2 shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Open in WhatsApp</span>
                <ExternalLink className="w-3 h-3 opacity-70" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {isAddCustomerOpen && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-sm w-full shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
                {t.newCustomer}
              </h3>
              <button
                onClick={() => setIsAddCustomerOpen(false)}
                disabled={isCustomerSaving}
                aria-label="Close new customer"
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCustomerSubmit} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Customer Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ba Bwalya, Mrs. Phiri"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phone Number (For WhatsApp reminders)
                </label>
                <input
                  type="tel"
                  placeholder="e.g. 0977 123 456"
                  inputMode="tel"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(sanitizePhoneInput(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white font-mono"
                />
              </div>

              {customerError && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-rose-800 bg-rose-50 rounded-xl p-2"
                >
                  {customerError}
                </p>
              )}
              <div className="pt-2 flex items-center space-x-2">
                <button
                  type="button"
                  disabled={isCustomerSaving}
                  onClick={() => setIsAddCustomerOpen(false)}
                  className="flex-1 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCustomerSaving}
                  className="flex-1 min-h-[44px] bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs py-2.5 rounded-xl shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors disabled:opacity-50"
                >
                  {isCustomerSaving ? 'Saving…' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
