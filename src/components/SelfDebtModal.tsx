import React, { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { RotateCcw, X } from 'lucide-react';
import { addMonths, isValidISODate, todayISODate } from '../engine/dates';
import { closeSelfDebtEarly, evaluateSelfDebtItem } from '../engine/selfDebt';
import type { SelfDebtItem } from '../engine/types';
import { formatIDR, formatShortDate } from '../lib/format';
import { formatIdrInput, formatLiveIdrString, parseIdrInput } from '../lib/idrInput';
import { useFinansStore } from '../store/useFinansStore';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface SelfDebtModalProps {
  open: boolean;
  item: SelfDebtItem | null;
  onOpenChange: (open: boolean) => void;
}

const DURATION_PRESETS = [6, 12, 24, 36] as const;

export const SelfDebtModal: React.FC<SelfDebtModalProps> = ({
  open,
  item,
  onOpenChange,
}) => {
  const createSelfDebtItem = useFinansStore((s) => s.createSelfDebtItem);
  const updateSelfDebtItem = useFinansStore((s) => s.updateSelfDebtItem);
  const closeSelfDebtItemEarly = useFinansStore((s) => s.closeSelfDebtItemEarly);
  const reopenSelfDebt = useFinansStore((s) => s.reopenSelfDebt);
  const deleteSelfDebtItem = useFinansStore((s) => s.deleteSelfDebtItem);
  const pushToast = useFinansStore((s) => s.pushToast);

  const isEdit = item !== null;
  const today = todayISODate();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [boughtDate, setBoughtDate] = useState(today);
  const [refreshDate, setRefreshDate] = useState(() => addMonths(today, 12));
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Close early panel state
  const [showCloseEarly, setShowCloseEarly] = useState(false);
  const [closedEarlyDate, setClosedEarlyDate] = useState(today);
  const [resaleInput, setResaleInput] = useState('');

  useEffect(() => {
    if (!open) return;
    const nowDate = todayISODate();
    setFormError(null);
    setIsSaving(false);
    setShowCloseEarly(false);
    setClosedEarlyDate(nowDate);
    setResaleInput('');

    if (item) {
      setName(item.name);
      setCategory(item.category ?? '');
      setPriceInput(formatIdrInput(item.purchasePrice));
      setBoughtDate(item.boughtDate);
      setRefreshDate(item.refreshDate);
      setNote(item.note ?? '');
    } else {
      setName('');
      setCategory('');
      setPriceInput('');
      setBoughtDate(nowDate);
      setRefreshDate(addMonths(nowDate, 12));
      setNote('');
    }
  }, [open, item]);

  const parsedPrice = useMemo(() => parseIdrInput(priceInput), [priceInput]);

  const previewView = useMemo(() => {
    if (
      parsedPrice === null ||
      parsedPrice <= 0 ||
      !isValidISODate(boughtDate) ||
      !isValidISODate(refreshDate) ||
      refreshDate <= boughtDate
    ) {
      return null;
    }
    const candidate: SelfDebtItem = {
      id: 'preview',
      name: name.trim() || 'Preview',
      purchasePrice: parsedPrice,
      boughtDate,
      refreshDate,
    };
    return evaluateSelfDebtItem(candidate, today);
  }, [parsedPrice, boughtDate, refreshDate, name, today]);

  const existingView = useMemo(
    () => (item ? evaluateSelfDebtItem(item, today) : null),
    [item, today],
  );

  const closeEarlyPreview = useMemo(() => {
    if (!item || !isValidISODate(closedEarlyDate)) return null;
    const resale = resaleInput.trim() ? (parseIdrInput(resaleInput) ?? undefined) : undefined;
    const simulated = closeSelfDebtEarly(item, closedEarlyDate, resale);
    return evaluateSelfDebtItem(simulated, today);
  }, [item, closedEarlyDate, resaleInput, today]);

  const applyPresetMonths = (months: number) => {
    if (!isValidISODate(boughtDate)) return;
    setRefreshDate(addMonths(boughtDate, months));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please enter an item name.');
      return;
    }
    if (parsedPrice === null || parsedPrice <= 0) {
      setFormError('Purchase price must be greater than 0.');
      return;
    }
    if (!isValidISODate(boughtDate) || !isValidISODate(refreshDate)) {
      setFormError('Please enter valid bought and refresh dates.');
      return;
    }
    if (refreshDate <= boughtDate) {
      setFormError('Refresh date must be after the bought date.');
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      if (isEdit && item) {
        await updateSelfDebtItem(item.id, {
          name: trimmedName,
          category: category.trim() || null,
          purchasePrice: parsedPrice,
          boughtDate,
          refreshDate,
          note: note.trim() || null,
        });
        pushToast(`Updated ${trimmedName}.`, 'success');
      } else {
        await createSelfDebtItem({
          name: trimmedName,
          purchasePrice: parsedPrice,
          boughtDate,
          refreshDate,
          ...(category.trim() ? { category: category.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        });
        pushToast(`Added ${trimmedName}.`, 'success');
      }
      onOpenChange(false);
    } catch {
      setFormError('Could not save purchase.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkClosedEarly = async () => {
    if (!item) return;
    if (!isValidISODate(closedEarlyDate)) {
      pushToast('Enter a valid close date.', 'error');
      return;
    }
    const resale = resaleInput.trim() ? parseIdrInput(resaleInput) : null;
    try {
      await closeSelfDebtItemEarly(
        item.id,
        closedEarlyDate,
        resale !== null ? resale : undefined,
      );
      pushToast(`Marked ${item.name} as closed early.`, 'success');
      onOpenChange(false);
    } catch {
      pushToast('Could not close purchase early.', 'error');
    }
  };

  const handleReopen = async () => {
    if (!item) return;
    try {
      await reopenSelfDebt(item.id);
      pushToast(`Reopened ${item.name} as active.`, 'success');
      onOpenChange(false);
    } catch {
      pushToast('Could not reopen purchase.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    try {
      await deleteSelfDebtItem(item.id);
      pushToast(`Deleted ${item.name}.`, 'success');
      onOpenChange(false);
    } catch {
      pushToast('Could not delete purchase.', 'error');
    }
  };

  const durationMonths = previewView ? (previewView.totalDays / 30).toFixed(1) : null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-[540px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-hairline bg-surface outline-none md:rounded-3xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
            <div>
              <Dialog.Title className="text-[16px] font-semibold text-ink-primary">
                {isEdit ? 'Edit purchase' : 'Add purchase'}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-ink-muted">
                Tracks a cash purchase with a linear daily countdown to its refresh date.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close purchase modal"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-muted hover:bg-canvas hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <form id="self-debt-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="sd-name"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    Item
                  </label>
                  <input
                    id="sd-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. MacBook Air M4, Running Shoes"
                    className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2 text-[14px] text-ink-primary outline-none focus:border-ink-slate"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sd-price"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    Purchase price
                  </label>
                  <div className="flex items-center rounded-xl border border-border-hairline bg-surface px-3.5 py-2 focus-within:border-ink-slate">
                    <span className="mr-1.5 text-[12px] font-medium text-ink-muted select-none">
                      Rp
                    </span>
                    <input
                      id="sd-price"
                      type="text"
                      inputMode="numeric"
                      required
                      value={priceInput}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setPriceInput(formatLiveIdrString(e.target.value))}
                      placeholder="0"
                      className="w-full bg-transparent text-right text-[14px] font-medium text-ink-primary tabular-nums outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sd-category"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    Category <span className="font-normal text-ink-muted">(optional)</span>
                  </label>
                  <input
                    id="sd-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Electronics, Gear"
                    className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2 text-[14px] text-ink-primary outline-none focus:border-ink-slate"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sd-bought"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    Bought date
                  </label>
                  <input
                    id="sd-bought"
                    type="date"
                    required
                    value={boughtDate}
                    onChange={(e) => setBoughtDate(e.target.value)}
                    className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2 text-[14px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sd-refresh"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    Refresh date
                  </label>
                  <input
                    id="sd-refresh"
                    type="date"
                    required
                    value={refreshDate}
                    onChange={(e) => setRefreshDate(e.target.value)}
                    className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2 text-[14px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                  />
                </div>
              </div>

              {/* Quick Duration Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-ink-muted">
                  Quick horizon:
                </span>
                {DURATION_PRESETS.map((months) => (
                  <button
                    key={months}
                    type="button"
                    onClick={() => applyPresetMonths(months)}
                    className="cursor-pointer rounded-full border border-border-hairline bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-primary tabular-nums hover:bg-border-hairline/60"
                  >
                    {months}m
                  </button>
                ))}
              </div>

              {/* Live Payoff Summary Bar */}
              {previewView && (
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-border-hairline bg-canvas/60 p-3 text-[12px]">
                  <div>
                    <p className="text-[11px] text-ink-muted">Daily burn</p>
                    <p className="mt-0.5 font-semibold text-ink-primary tabular-nums">
                      {formatIDR(previewView.dailyBurn)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">Monthly burn</p>
                    <p className="mt-0.5 font-semibold text-debt-walnut tabular-nums">
                      {formatIDR(previewView.monthlyBurn)}
                    </p>
                    <p className="text-[10px] text-ink-muted">30-day equivalent</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">Duration</p>
                    <p className="mt-0.5 font-semibold text-ink-primary tabular-nums">
                      {durationMonths} mo
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="sd-note"
                  className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                >
                  Note <span className="font-normal text-ink-muted">(optional)</span>
                </label>
                <textarea
                  id="sd-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional details about this purchase"
                  className="w-full resize-none rounded-xl border border-border-hairline bg-surface px-3.5 py-2 text-[13px] text-ink-primary outline-none focus:border-ink-slate"
                />
              </div>

              {formError && (
                <p role="alert" className="text-[12px] font-medium text-delta-down">
                  {formError}
                </p>
              )}
            </form>

            {/* Edit-only Lifecycle Actions */}
            {isEdit && item && existingView && (
              <section className="mt-5 flex flex-col gap-4 border-t border-border-hairline pt-4">
                {existingView.status === 'closed_early' ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-border-hairline bg-canvas/50 p-3.5">
                    <div className="text-[12px] text-ink-muted tabular-nums">
                      <p className="font-semibold text-ink-primary">
                        Closed early on {formatShortDate(item.closedEarlyDate ?? null)}
                      </p>
                      {item.resalePrice !== undefined && (
                        <p className="mt-0.5">Resale price: {formatIDR(item.resalePrice)}</p>
                      )}
                      {existingView.realizedDailyCostRounded !== null && (
                        <p className="mt-0.5">
                          Realized daily cost:{' '}
                          <span className="font-semibold text-ink-primary">
                            {formatIDR(existingView.realizedDailyCostRounded)}/day
                          </span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleReopen()}
                      className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-3.5 py-1.5 text-[12px] font-semibold text-ink-primary hover:bg-canvas"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Reopen as active
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowCloseEarly((v) => !v)}
                      className="w-fit cursor-pointer rounded-full border border-border-hairline bg-surface px-3.5 py-1.5 text-[12px] font-medium text-ink-primary hover:bg-canvas"
                    >
                      {showCloseEarly ? 'Hide close early options' : 'Close early (broken / sold)'}
                    </button>

                    {showCloseEarly && (
                      <div className="flex flex-col gap-3 rounded-xl border border-border-hairline bg-canvas/50 p-3.5">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="sd-close-date"
                              className="mb-1 block text-[11px] font-medium text-ink-muted"
                            >
                              Closed date
                            </label>
                            <input
                              id="sd-close-date"
                              type="date"
                              value={closedEarlyDate}
                              onChange={(e) => setClosedEarlyDate(e.target.value)}
                              className="w-full rounded-lg border border-border-hairline bg-surface px-2.5 py-1.5 text-[12px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="sd-resale"
                              className="mb-1 block text-[11px] font-medium text-ink-muted"
                            >
                              Resale price (optional)
                            </label>
                            <div className="flex items-center rounded-lg border border-border-hairline bg-surface px-2.5 py-1.5 focus-within:border-ink-slate">
                              <span className="mr-1 text-[11px] text-ink-muted">Rp</span>
                              <input
                                id="sd-resale"
                                type="text"
                                inputMode="numeric"
                                value={resaleInput}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) =>
                                  setResaleInput(formatLiveIdrString(e.target.value))
                                }
                                placeholder="0"
                                className="w-full bg-transparent text-right text-[12px] font-medium text-ink-primary tabular-nums outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        {closeEarlyPreview?.realizedDailyCostRounded !== null &&
                          closeEarlyPreview?.realizedDailyCostRounded !== undefined && (
                            <p className="text-[12px] text-ink-muted tabular-nums">
                              Realized daily cost:{' '}
                              <span className="font-semibold text-ink-primary">
                                {formatIDR(closeEarlyPreview.realizedDailyCostRounded)}/day
                              </span>
                            </p>
                          )}

                        <button
                          type="button"
                          onClick={() => void handleMarkClosedEarly()}
                          className="w-fit cursor-pointer rounded-full bg-ink-slate px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-ink-primary"
                        >
                          Mark closed early
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <ConfirmDeleteButton
                  label="Delete purchase"
                  confirmLabel="Confirm delete"
                  warning="This permanently removes this purchase from your self-debt ledger."
                  onConfirm={handleDelete}
                />
              </section>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-border-hairline px-5 py-4">
            <Dialog.Close className="cursor-pointer rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-medium text-ink-primary hover:bg-canvas">
              Cancel
            </Dialog.Close>
            <button
              type="submit"
              form="self-debt-form"
              disabled={isSaving}
              className="cursor-pointer rounded-full bg-cta-marigold px-5 py-2 text-[13px] font-semibold text-ink-primary transition-colors hover:bg-[#eab024] disabled:opacity-50"
            >
              {isSaving ? 'Saving…' : isEdit ? 'Save changes' : 'Add purchase'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
