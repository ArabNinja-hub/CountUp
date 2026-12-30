import React, { useEffect, useMemo, useState } from 'react';
import { useShop } from '../context/ShopContext';
import {
  Boxes,
  Plus,
  AlertTriangle,
  Search,
  Edit2,
  Trash2,
  X,
  PackagePlus,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import { Item } from '../types';
import { useToast } from './Toast';
import { ConfirmDialog } from './ConfirmDialog';
import { formatKwacha, sanitizeIntegerInput, sanitizeMoneyInput } from '../utils/format';
import { parseKwachaToNgwee } from '../utils/money';
import { StockTools } from './StockTools';
import { stockCopy } from '../i18n/screenText';
import {
  businessEntryCopy,
  entryCategoryLabel,
  entryDetailsEntries,
  entryFieldCopy,
  entryFieldOptionLabel,
} from '../i18n/businessEntryText';
import {
  ENTRY_CATEGORY_MAX_LENGTH,
  getBusinessEntryConfig,
  normalizeEntryCategory,
  normalizeEntryDetails,
  type EntryCategoryId,
} from '../../shared/businessEntryTypes';
import { useIndustry } from '../services/industryStore';
import { productVisual } from '../utils/productVisual';

export const StockScreen: React.FC<{ initialAdd?: boolean; onConsumedInitialAdd?: () => void }> = ({
  initialAdd,
  onConsumedInitialAdd,
}) => {
  const {
    shop,
    items,
    archivedItems,
    addItem,
    updateItem,
    quickRestock,
    deleteItem,
    restoreItem,
    t,
    language,
    subscription,
  } = useShop();
  const readOnly = subscription ? subscription.canRecordSales === false : false;
  const { notify } = useToast();
  const s = stockCopy[language] ?? stockCopy.en;
  const { businessType } = useIndustry(shop?.id);
  const entryConfig = getBusinessEntryConfig(businessType);
  const entryCopy = businessEntryCopy[language] ?? businessEntryCopy.en;
  const presetCategories = entryConfig.categories.filter((id) => id !== 'other');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'all' | 'low' | 'archived'>('all');
  const [adjustingItem, setAdjustingItem] = useState<Item | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(Boolean(initialAdd));
  useEffect(() => {
    if (initialAdd) onConsumedInitialAdd?.();
  }, [initialAdd, onConsumedInitialAdd]);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [showItemOptions, setShowItemOptions] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    unitLabel: '',
    buyingPrice: '',
    sellingPrice: '',
    quantity: '',
    lowStockThreshold: '0',
  });
  const [categoryChoice, setCategoryChoice] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [details, setDetails] = useState<Record<string, string>>({});

  // Calculate stock stats
  const totalStockValue = useMemo(() => {
    return items.reduce((sum, item) => sum + item.sellingPrice * item.quantity, 0);
  }, [items]);

  const totalCostValue = useMemo(() => {
    return items.reduce((sum, item) => sum + item.buyingPrice * item.quantity, 0);
  }, [items]);

  const lowStockItems = useMemo(() => {
    return items.filter((i) => i.quantity <= i.lowStockThreshold);
  }, [items]);

  const filteredItems = useMemo(() => {
    let result =
      activeSubTab === 'archived' ? archivedItems : activeSubTab === 'low' ? lowStockItems : items;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.category ?? '').toLowerCase().includes(q) ||
          entryCategoryLabel(entryCopy, i.category).toLowerCase().includes(q)
      );
    }
    return result;
  }, [items, archivedItems, lowStockItems, activeSubTab, searchQuery, entryCopy]);

  // Open add modal
  const handleOpenAdd = () => {
    if (readOnly) return;
    setEditingItem(null);
    setFormError('');
    setShowItemOptions(false);
    setFormData({
      name: '',
      unitLabel: '',
      buyingPrice: '',
      sellingPrice: '',
      quantity: '',
      lowStockThreshold: '0',
    });
    setCategoryChoice(entryConfig.categories.length === 0 ? 'other' : '');
    setCustomCategory('');
    setDetails({});
    setIsAddModalOpen(true);
  };

  // Open edit modal
  const handleOpenEdit = (item: Item) => {
    if (readOnly) return;
    setEditingItem(item);
    setFormError('');
    setShowItemOptions(false);
    setFormData({
      name: item.name,
      unitLabel: item.unitLabel || '',
      buyingPrice: item.buyingPriceKnown === false ? '' : item.buyingPrice.toString(),
      sellingPrice: item.sellingPrice.toString(),
      quantity: item.quantity.toString(),
      lowStockThreshold: item.lowStockThreshold.toString(),
    });
    const itemCategory = item.category ?? '';
    const isPreset =
      itemCategory !== '' &&
      itemCategory !== 'other' &&
      entryConfig.categories.includes(itemCategory as EntryCategoryId);
    setCategoryChoice(
      isPreset ? itemCategory : itemCategory || entryConfig.categories.length === 0 ? 'other' : ''
    );
    setCustomCategory(isPreset ? '' : itemCategory);
    setDetails(item.details ?? {});
    setIsAddModalOpen(true);
  };

  // Save (add or edit), validating every field before anything is written
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || readOnly) return;
    setFormError('');

    const name = formData.name.trim();
    let buying: number;
    let selling: number;
    try {
      buying = formData.buyingPrice.trim()
        ? parseKwachaToNgwee(formData.buyingPrice, true) / 100
        : 0;
      selling = parseKwachaToNgwee(formData.sellingPrice) / 100;
    } catch (error) {
      setFormError(error instanceof Error ? error.message : s.errPrices);
      return;
    }
    const qty = Number(formData.quantity);
    const threshold = Number(formData.lowStockThreshold);
    if (!name) {
      setFormError(s.errName);
      return;
    }
    if (!formData.quantity.trim() || !Number.isSafeInteger(qty) || qty < 0 || qty > 1_000_000) {
      setFormError(s.errQty);
      return;
    }
    if (
      !formData.lowStockThreshold.trim() ||
      !Number.isSafeInteger(threshold) ||
      threshold < 0 ||
      threshold > 1_000_000
    ) {
      setShowItemOptions(true);
      setFormError(s.errThreshold);
      return;
    }

    const category =
      entryConfig.categories.length === 0 || categoryChoice === 'other'
        ? normalizeEntryCategory(customCategory)
        : normalizeEntryCategory(categoryChoice);
    const cleanDetails = normalizeEntryDetails(details);

    setIsSaving(true);
    try {
      if (editingItem) {
        await updateItem(editingItem.id, {
          name,
          unitLabel: formData.unitLabel.trim(),
          category,
          details: cleanDetails,
          buyingPrice: buying,
          buyingPriceKnown: Boolean(formData.buyingPrice.trim()),
          sellingPrice: selling,
          quantity: qty,
          lowStockThreshold: threshold,
        });
        notify(`${name} updated`, {
          kind: 'success',
          detail: `${qty} in stock · selling at ${formatKwacha(selling)}`,
        });
      } else {
        await addItem({
          name,
          unitLabel: formData.unitLabel.trim(),
          category,
          details: cleanDetails,
          buyingPrice: buying,
          buyingPriceKnown: Boolean(formData.buyingPrice.trim()),
          sellingPrice: selling,
          quantity: qty,
          lowStockThreshold: threshold,
        });
        notify(`${name} added to your stock book`, {
          kind: 'success',
          detail: `${qty} in stock · selling at ${formatKwacha(selling)}`,
        });
      }
      setIsAddModalOpen(false);
    } catch (err) {
      notify('Could not save that item', {
        kind: 'error',
        detail: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestore = async (item: Item) => {
    if (readOnly) return;
    try {
      await restoreItem(item);
      notify(`${item.name} restored to stock`);
    } catch (err) {
      notify('Could not restore this item', {
        kind: 'error',
        detail: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  // Delete with an undo, so a mis-tap cannot lose a product and its prices
  const handleConfirmDelete = async () => {
    if (!itemToDelete || readOnly) return;
    setIsDeleting(true);
    const removed = itemToDelete;
    try {
      await deleteItem(removed.id);
      setItemToDelete(null);
      notify(`${removed.name} removed from stock`, {
        kind: 'info',
        detail: 'Past sales that include it are kept for your reports.',
        action: { label: 'Undo', onClick: () => void handleRestore(removed) },
      });
    } catch (err) {
      setItemToDelete(null);
      notify('Could not remove this item', {
        kind: 'error',
        detail: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRestock = async (item: Item, amount: number) => {
    if (readOnly) return;
    try {
      await quickRestock(item.id, amount);
      notify(`${item.name} restocked +${amount}`, {
        kind: 'success',
        detail: `Now ${item.quantity + amount} in stock`,
      });
    } catch (err) {
      notify('Could not restock this item', {
        kind: 'error',
        detail: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const previewMargin = useMemo(() => {
    const buy = parseFloat(formData.buyingPrice);
    const sell = parseFloat(formData.sellingPrice);
    if (!Number.isFinite(sell) || sell <= 0 || !Number.isFinite(buy)) return null;
    const cost = buy;
    const profit = sell - cost;
    const pct = cost > 0 ? Math.round((profit / cost) * 100).toString() : '—';
    return { profit, pct, isLoss: profit < 0, missingCost: !Number.isFinite(buy) };
  }, [formData.buyingPrice, formData.sellingPrice]);

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            {s.title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            {s.productsCount(items.length)}
            {lowStockItems.length > 0 ? s.runningLow(lowStockItems.length) : ''}
          </p>
        </div>
        {!readOnly && (
          <button
            onClick={handleOpenAdd}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white shadow-[0_5px_14px_rgba(6,78,59,0.16)] transition-colors hover:bg-emerald-900"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addItem.replace(/^\+\s*/, '')}</span>
          </button>
        )}
      </div>

      <details className="rounded-2xl border border-slate-200/80 bg-white px-4 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
        <summary className="min-h-[44px] cursor-pointer py-3 text-sm font-bold text-slate-700">
          {s.stockValue}
        </summary>
        <div className="grid gap-3 pb-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-bold text-slate-600">{s.stockAtSelling}</p>
            <p className="mt-1 text-xl font-black tabular-nums text-emerald-900">
              K {totalStockValue.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-bold text-slate-600">{s.stockCost}</p>
            <p className="mt-1 text-xl font-black tabular-nums text-slate-900">
              K {totalCostValue.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {items.some((item) => item.buyingPriceKnown === false)
                ? s.someCostsMissing
                : s.potentialProfit((totalStockValue - totalCostValue).toLocaleString())}
            </p>
          </div>
        </div>
      </details>

      {/* Control Bar: Subtabs + Search */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-[0_4px_18px_rgba(15,23,42,0.035)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Subtabs */}
        <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveSubTab('all')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeSubTab === 'all'
                ? 'bg-white text-emerald-900 shadow-[0_4px_18px_rgba(15,23,42,0.035)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.allStockTab} ({items.length})
          </button>

          <button
            onClick={() => setActiveSubTab('low')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${
              activeSubTab === 'low'
                ? 'bg-amber-100 text-amber-900 shadow-[0_4px_18px_rgba(15,23,42,0.035)]'
                : 'text-slate-600 hover:text-amber-800'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>{t.lowStockTab}</span>
            {lowStockItems.length > 0 && (
              <span className="bg-amber-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {lowStockItems.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveSubTab('archived')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${activeSubTab === 'archived' ? 'bg-white text-emerald-900 shadow-[0_4px_18px_rgba(15,23,42,0.035)]' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {s.archivedTab(archivedItems.length)}
          </button>
        </div>

        {/* Search Input */}
        <div className="relative flex-1 lg:max-w-xs">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchItem}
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

      <StockTools adjustingItem={adjustingItem} onCloseAdjustment={() => setAdjustingItem(null)} />

      {/* Items List / Table */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
          <Boxes className="w-12 h-12 text-slate-300 mx-auto mb-2" />
          {searchQuery.trim() ? (
            <>
              <h3 className="font-bold text-slate-800 text-sm">
                {s.nothingMatches(searchQuery.trim())}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {s.stockBookNote(items.length)}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  onClick={() => setSearchQuery('')}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors"
                >
                  {s.clearSearch}
                </button>
                {!readOnly && (
                  <button
                    onClick={handleOpenAdd}
                    className="bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors"
                  >
                    {t.addItem}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <h3 className="font-bold text-slate-800 text-sm">
                {activeSubTab === 'archived'
                  ? s.noArchived
                  : activeSubTab === 'low'
                    ? s.nothingLow
                    : t.noItemsYet}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {activeSubTab === 'archived'
                  ? s.archivedHint
                  : activeSubTab === 'low'
                    ? s.lowHint
                    : t.noItemsYetHint}
              </p>
              {activeSubTab === 'all' && !readOnly && (
                <button
                  onClick={handleOpenAdd}
                  className="mt-4 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors"
                >
                  {t.addItem}
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {filteredItems.map((item) => {
            const isOutOfStock = item.quantity === 0;
            const isLowStock = item.quantity <= item.lowStockThreshold;
            const visual = productVisual(item.name, item.id);
            const itemCategory = entryCategoryLabel(entryCopy, item.category);
            const itemDetails = entryDetailsEntries(entryCopy, entryConfig, item.details);

            return (
              <div
                key={item.id}
                className={`flex flex-col rounded-2xl border bg-white p-3.5 shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors ${
                  isLowStock ? 'border-amber-200' : 'border-slate-200/90'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold text-white shadow-[0_4px_18px_rgba(15,23,42,0.035)]"
                    style={{ backgroundColor: visual.color }}
                    aria-hidden="true"
                  >
                    {visual.letter}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {item.name}
                        {item.unitLabel ? ` · ${item.unitLabel}` : ''}
                      </span>
                      {isOutOfStock ? (
                        <span className="rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          {t.outOfStock}
                        </span>
                      ) : isLowStock ? (
                        <span className="rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          {s.lowStockWarn(item.lowStockThreshold)}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {s.selling}{' '}
                      <span className="font-extrabold tabular-nums text-emerald-900">
                        K {item.sellingPrice.toFixed(2)}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      {item.buyingPriceKnown === false ? (
                        <span>{s.costNotRecorded}</span>
                      ) : (
                        <>
                          {s.costCol}{' '}
                          <span className="font-semibold tabular-nums text-slate-600">
                            K {item.buyingPrice.toFixed(2)}
                          </span>
                        </>
                      )}
                    </p>
                    {item.buyingPriceKnown !== false && (
                      <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                        {s.profitLine((item.sellingPrice - item.buyingPrice).toFixed(2))}
                      </p>
                    )}
                    {(itemCategory || itemDetails.length > 0) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {itemCategory && (
                          <span className="rounded-md border border-emerald-100 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            {entryCopy.categoryRowLabel}: {itemCategory}
                          </span>
                        )}
                        {itemDetails.map((detail) => (
                          <span
                            key={detail.id}
                            className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                          >
                            {detail.label}: {detail.value}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-xs font-extrabold tabular-nums ${
                        isOutOfStock
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : isLowStock
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-emerald-100 bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {item.quantity}
                    </span>
                    <span className="text-[9.5px] font-bold uppercase tracking-wide text-slate-400">
                      {s.inStockCol}
                    </span>
                    {!readOnly &&
                      activeSubTab !== 'archived' &&
                      [5, 10].map((amount) => (
                        <button
                          key={amount}
                          onClick={() => void handleRestock(item, amount)}
                          title={s.addUnits(amount)}
                          className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
                        >
                          +{amount}
                        </button>
                      ))}
                  </div>
                </div>

                {!readOnly && (
                  <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                    {activeSubTab === 'archived' ? (
                      <button
                        onClick={() => void handleRestore(item)}
                        className="min-h-[40px] px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-50 rounded-lg flex items-center gap-1"
                        aria-label={`Restore ${item.name}`}
                      >
                        <RotateCcw className="w-4 h-4" />
                        {s.restore}
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => setAdjustingItem(item)}
                          className="flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-emerald-800"
                          title={s.adjustStock}
                          aria-label={`Adjust stock for ${item.name}`}
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                          <span>{s.adjust}</span>
                        </button>
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          title={s.editItemTitle}
                          aria-label={`Edit ${item.name}`}
                        >
                          <Edit2 className="w-4 h-4" />
                          <span>{s.edit}</span>
                        </button>
                        <button
                          onClick={() => setItemToDelete(item)}
                          className="flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title={s.archiveItem}
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>{s.archive}</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Modal Sheet */}
      {isAddModalOpen && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingItem ? 'Edit product' : 'Add product'}
            className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                  <PackagePlus className="w-[18px] h-[18px]" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
                    {editingItem ? s.editProduct : t.addItem}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {editingItem ? s.updatePrices : s.addMerch}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                disabled={isSaving}
                aria-label={s.closeForm}
                className="h-10 w-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <label className="block text-xs font-bold text-slate-700">
                {t.itemName} *
                <input
                  type="text"
                  required
                  autoFocus={!editingItem}
                  autoComplete="off"
                  placeholder={s.namePh}
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({ ...formData, name: e.target.value });
                    setFormError('');
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                />
              </label>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">{entryCopy.categoryLabel}</p>
                {presetCategories.length > 0 && (
                  <div
                    role="group"
                    aria-label={entryCopy.categoryLabel}
                    className="flex flex-wrap gap-1.5"
                  >
                    {presetCategories.map((categoryId) => {
                      const selected = categoryChoice === categoryId;
                      return (
                        <button
                          key={categoryId}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setCategoryChoice(selected ? '' : categoryId);
                            setCustomCategory('');
                          }}
                          className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                            selected
                              ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-200'
                          }`}
                        >
                          {entryCopy.categories[categoryId]}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      aria-pressed={categoryChoice === 'other'}
                      onClick={() => {
                        const next = categoryChoice === 'other' ? '' : 'other';
                        setCategoryChoice(next);
                        if (next !== 'other') setCustomCategory('');
                      }}
                      className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        categoryChoice === 'other'
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-200'
                      }`}
                    >
                      {entryCopy.otherCategory}
                    </button>
                  </div>
                )}
                {(entryConfig.categories.length === 0 || categoryChoice === 'other') && (
                  <label className="block text-xs font-bold text-slate-700">
                    {entryCopy.customCategoryLabel}
                    <input
                      type="text"
                      maxLength={ENTRY_CATEGORY_MAX_LENGTH}
                      autoComplete="off"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder={entryCopy.customCategoryPlaceholder}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                    />
                  </label>
                )}
                <p className="text-[11px] font-normal text-slate-500">{entryCopy.categoryHint}</p>
              </div>

              {entryConfig.fields.length > 0 && (
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div>
                    <p className="text-xs font-bold text-slate-700">
                      {entryCopy.fieldsSectionLabel}
                    </p>
                    <p className="text-[11px] font-normal text-slate-500">{entryCopy.fieldsHint}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {entryConfig.fields.map((spec) => {
                      const fieldCopy = entryFieldCopy(entryCopy, spec);
                      if (spec.kind === 'choice') {
                        const options = spec.options ?? [];
                        return (
                          <div key={spec.id} className="col-span-2 space-y-1">
                            <p className="text-xs font-bold text-slate-700">{fieldCopy.label}</p>
                            <div
                              role="group"
                              aria-label={fieldCopy.label}
                              className="flex flex-wrap gap-1.5"
                            >
                              {options.map((option) => {
                                const selected = details[spec.id] === option;
                                return (
                                  <button
                                    key={option}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() =>
                                      setDetails({
                                        ...details,
                                        [spec.id]: selected ? '' : option,
                                      })
                                    }
                                    className={`min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                                      selected
                                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                                        : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200'
                                    }`}
                                  >
                                    {entryFieldOptionLabel(entryCopy, option)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }
                      return (
                        <label key={spec.id} className="block text-xs font-bold text-slate-700">
                          {fieldCopy.label}
                          <input
                            type="text"
                            maxLength={spec.maxLength}
                            autoComplete="off"
                            value={details[spec.id] ?? ''}
                            onChange={(e) => setDetails({ ...details, [spec.id]: e.target.value })}
                            placeholder={fieldCopy.placeholder}
                            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-bold text-slate-700">
                  {t.sellingPrice} *
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    required
                    placeholder={s.sellingPh}
                    value={formData.sellingPrice}
                    onChange={(e) => {
                      setFormData({
                        ...formData,
                        sellingPrice: sanitizeMoneyInput(e.target.value),
                      });
                      setFormError('');
                    }}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                  />
                  <span className="mt-1 block text-[11px] font-normal text-slate-500">
                    {s.whatYouSellFor}
                  </span>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  {t.buyingPrice}
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={s.buyingPh}
                    value={formData.buyingPrice}
                    onChange={(e) =>
                      setFormData({ ...formData, buyingPrice: sanitizeMoneyInput(e.target.value) })
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                  />
                  <span className="mt-1 block text-[11px] font-normal text-slate-500">
                    {s.optionalProfit}
                  </span>
                </label>
              </div>

              {previewMargin &&
                (previewMargin.isLoss ? (
                  <div className="flex items-start gap-1.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{s.wouldLose(formatKwacha(Math.abs(previewMargin.profit)))}</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
                    <span>{s.profitEach}</span>
                    <span className="font-extrabold tabular-nums">
                      +{formatKwacha(previewMargin.profit)}
                      {previewMargin.missingCost ? '' : ` (${previewMargin.pct}%)`}
                    </span>
                  </div>
                ))}

              <label className="block text-xs font-bold text-slate-700">
                {t.inStock} ({t.qty}) *
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  placeholder="e.g. 50"
                  value={formData.quantity}
                  onChange={(e) => {
                    setFormData({ ...formData, quantity: sanitizeIntegerInput(e.target.value) });
                    setFormError('');
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white"
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  {s.howManyNow}
                </span>
              </label>

              <details
                open={showItemOptions}
                onToggle={(event) => setShowItemOptions(event.currentTarget.open)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3"
              >
                <summary className="min-h-[44px] cursor-pointer py-3 text-xs font-bold text-slate-700">
                  {s.moreOptions}
                </summary>
                <div className="space-y-3 pb-3">
                  <label className="block text-xs font-bold text-slate-700">
                    {s.unitLabel}
                    <input
                      type="text"
                      maxLength={40}
                      value={formData.unitLabel}
                      onChange={(e) => setFormData({ ...formData, unitLabel: e.target.value })}
                      placeholder={s.unitPh}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-700">
                    {s.lowAlert}
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={formData.lowStockThreshold}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          lowStockThreshold: sanitizeIntegerInput(e.target.value),
                        })
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900"
                    />
                    <span className="mt-1 block text-[11px] font-normal text-slate-500">
                      {s.lowAlertHint}
                    </span>
                  </label>
                </div>
              </details>

              {formError && (
                <p
                  role="alert"
                  className="text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-2.5 flex items-start gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </p>
              )}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  disabled={isSaving}
                  className="min-h-[44px] flex-1 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                >
                  {s.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[44px] flex-1 rounded-xl bg-emerald-800 text-xs font-bold text-white shadow-[0_4px_18px_rgba(15,23,42,0.035)] hover:bg-emerald-900 disabled:opacity-50"
                >
                  {isSaving ? s.saving : editingItem ? s.saveChanges : t.addItem}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {itemToDelete && !readOnly && (
        <ConfirmDialog
          title={s.removeTitle(itemToDelete.name)}
          description={
            <>
              <p>{s.removeBody}</p>
              <p className="text-slate-500">{s.undoHint}</p>
            </>
          }
          confirmLabel={s.removeItem}
          busy={isDeleting}
          onCancel={() => setItemToDelete(null)}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
};
