import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { RotateCcw, X } from 'lucide-react';
import { DEFAULT_CURRENCY, getCurrencySymbol } from '../engine/currency';
import { addMonths, isValidISODate, todayISODate } from '../engine/dates';
import { closeSelfDebtEarly, evaluateSelfDebtItem } from '../engine/selfDebt';
import type { SelfDebtItem } from '../engine/types';
import { formatCurrency, formatDurationMonths, formatShortDate } from '../lib/format';
import {
  formatAmountInput,
  formatLiveAmountString,
  parseAmountInput,
} from '../lib/idrInput';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';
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
  const { lang, t } = useI18n();
  const currency = useFinerraStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);
  const currencySymbol = getCurrencySymbol(currency);
  const createSelfDebtItem = useFinerraStore((s) => s.createSelfDebtItem);
  const updateSelfDebtItem = useFinerraStore((s) => s.updateSelfDebtItem);
  const closeSelfDebtItemEarly = useFinerraStore((s) => s.closeSelfDebtItemEarly);
  const reopenSelfDebt = useFinerraStore((s) => s.reopenSelfDebt);
  const deleteSelfDebtItem = useFinerraStore((s) => s.deleteSelfDebtItem);
  const pushToast = useFinerraStore((s) => s.pushToast);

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

  const prevLangRef = useRef(lang);

  useEffect(() => {
    if (!open) return;
    const nowDate = todayISODate();
    setFormError(null);
    setIsSaving(false);
    setShowCloseEarly(false);
    setClosedEarlyDate(nowDate);
    setResaleInput('');
    prevLangRef.current = lang;

    if (item) {
      setName(item.name);
      setCategory(item.category ?? '');
      setPriceInput(formatAmountInput(item.purchasePrice, lang));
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

  useEffect(() => {
    if (prevLangRef.current === lang) return;
    const oldLang = prevLangRef.current;
    prevLangRef.current = lang;
    const reformat = (raw: string) => {
      const parsed = parseAmountInput(raw, oldLang);
      return parsed === null ? '' : formatAmountInput(parsed, lang);
    };
    setPriceInput((v) => reformat(v));
    setResaleInput((v) => reformat(v));
  }, [lang]);

  const parsedPrice = useMemo(() => parseAmountInput(priceInput, lang), [priceInput, lang]);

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
    const resale = resaleInput.trim()
      ? (parseAmountInput(resaleInput, lang) ?? undefined)
      : undefined;
    const simulated = closeSelfDebtEarly(item, closedEarlyDate, resale);
    return evaluateSelfDebtItem(simulated, today);
  }, [item, closedEarlyDate, resaleInput, today, lang]);

  const applyPresetMonths = (months: number) => {
    if (!isValidISODate(boughtDate)) return;
    setRefreshDate(addMonths(boughtDate, months));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError(t.selfDebtModal.errNameRequired);
      return;
    }
    if (parsedPrice === null || parsedPrice <= 0) {
      setFormError(t.selfDebtModal.errPricePositive);
      return;
    }
    if (!isValidISODate(boughtDate) || !isValidISODate(refreshDate)) {
      setFormError(t.selfDebtModal.errDatesInvalid);
      return;
    }
    if (refreshDate <= boughtDate) {
      setFormError(t.selfDebtModal.errRefreshAfterBought);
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
        pushToast(t.selfDebtModal.updatedToast(trimmedName), 'success');
      } else {
        await createSelfDebtItem({
          name: trimmedName,
          purchasePrice: parsedPrice,
          boughtDate,
          refreshDate,
          ...(category.trim() ? { category: category.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        });
        pushToast(t.selfDebtModal.addedToast(trimmedName), 'success');
      }
      onOpenChange(false);
    } catch {
      setFormError(t.selfDebtModal.errSaveFailed);
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkClosedEarly = async () => {
    if (!item) return;
    if (!isValidISODate(closedEarlyDate)) {
      pushToast(t.selfDebtModal.invalidCloseDateToast, 'error');
      return;
    }
    const resale = resaleInput.trim() ? parseAmountInput(resaleInput, lang) : null;
    try {
      await closeSelfDebtItemEarly(
        item.id,
        closedEarlyDate,
        resale !== null ? resale : undefined,
      );
      pushToast(t.selfDebtModal.closedEarlyToast(item.name), 'success');
      onOpenChange(false);
    } catch {
      pushToast(t.selfDebtModal.closeEarlyFailedToast, 'error');
    }
  };

  const handleReopen = async () => {
    if (!item) return;
    try {
      await reopenSelfDebt(item.id);
      pushToast(t.selfDebtModal.reopenedToast(item.name), 'success');
      onOpenChange(false);
    } catch {
      pushToast(t.selfDebtModal.reopenFailedToast, 'error');
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    try {
      await deleteSelfDebtItem(item.id);
      pushToast(t.selfDebtModal.deletedToast(item.name), 'success');
      onOpenChange(false);
    } catch {
      pushToast(t.selfDebtModal.deleteFailedToast, 'error');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 dark:bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-hairline bg-surface outline-none md:rounded-3xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
            <div>
              <Dialog.Title className="text-[16px] font-semibold text-ink-primary">
                {isEdit ? t.selfDebtModal.editTitle : t.selfDebtModal.addTitle}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-ink-muted">
                {t.selfDebtModal.description}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t.selfDebtModal.closeAria}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-muted hover:bg-subtle hover:text-ink-primary"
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
                    {t.selfDebtModal.itemLabel}
                  </label>
                  <input
                    id="sd-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.selfDebtModal.itemPlaceholder}
                    className="min-h-[44px] w-full rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 text-[14px] text-ink-primary outline-none focus:border-ink-slate lg:min-h-[40px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sd-price"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    {t.selfDebtModal.priceLabel}
                  </label>
                  <div className="flex min-h-[44px] items-center rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 focus-within:border-ink-slate lg:min-h-[40px]">
                    <span className="mr-1.5 whitespace-nowrap text-[12px] font-medium text-ink-muted select-none">
                      {currencySymbol}
                    </span>
                    <input
                      id="sd-price"
                      type="text"
                      inputMode="decimal"
                      required
                      value={priceInput}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        setPriceInput(formatLiveAmountString(e.target.value, lang))
                      }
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
                    {t.selfDebtModal.categoryLabel}{' '}
                    <span className="font-normal text-ink-muted">{t.common.optional}</span>
                  </label>
                  <input
                    id="sd-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder={t.selfDebtModal.categoryPlaceholder}
                    className="min-h-[44px] w-full rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 text-[14px] text-ink-primary outline-none focus:border-ink-slate lg:min-h-[40px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sd-bought"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    {t.selfDebtModal.boughtDateLabel}
                  </label>
                  <input
                    id="sd-bought"
                    type="date"
                    required
                    value={boughtDate}
                    onChange={(e) => setBoughtDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 text-[14px] text-ink-primary tabular-nums outline-none focus:border-ink-slate lg:min-h-[40px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sd-refresh"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    {t.selfDebtModal.refreshDateLabel}
                  </label>
                  <input
                    id="sd-refresh"
                    type="date"
                    required
                    value={refreshDate}
                    onChange={(e) => setRefreshDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 text-[14px] text-ink-primary tabular-nums outline-none focus:border-ink-slate lg:min-h-[40px]"
                  />
                </div>
              </div>

              {/* Quick Duration Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-ink-muted">
                  {t.selfDebtModal.quickHorizon}
                </span>
                {DURATION_PRESETS.map((months) => (
                  <button
                    key={months}
                    type="button"
                    onClick={() => applyPresetMonths(months)}
                    className="min-h-[34px] cursor-pointer rounded-full border border-border-hairline bg-subtle px-3 py-1 text-[12px] font-medium text-ink-primary tabular-nums transition-colors hover:bg-border-hairline/70"
                  >
                    {t.selfDebtModal.presetMonths(months)}
                  </button>
                ))}
              </div>

              {/* Live Payoff Summary Bar */}
              {previewView && (
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-border-hairline bg-subtle/60 p-3 text-[12px]">
                  <div>
                    <p className="text-[11px] text-ink-muted">{t.selfDebtModal.dailyBurn}</p>
                    <p className="mt-0.5 font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                      {formatCurrency(previewView.dailyBurn, currency, lang)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">{t.selfDebtModal.monthlyBurn}</p>
                    <p className="mt-0.5 font-semibold whitespace-nowrap text-debt-walnut tabular-nums">
                      {formatCurrency(previewView.monthlyBurn, currency, lang)}
                    </p>
                    <p className="text-[10px] text-ink-muted">
                      {t.common.thirtyDayEquivalent}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">{t.selfDebtModal.duration}</p>
                    <p className="mt-0.5 font-semibold text-ink-primary tabular-nums">
                      {formatDurationMonths(previewView.totalDays, lang)}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="sd-note"
                  className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                >
                  {t.selfDebtModal.noteLabel}{' '}
                  <span className="font-normal text-ink-muted">{t.common.optional}</span>
                </label>
                <textarea
                  id="sd-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.selfDebtModal.notePlaceholder}
                  className="w-full resize-none rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 text-[13px] text-ink-primary outline-none focus:border-ink-slate"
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
                        {t.selfDebtModal.closedEarlyOn(
                          formatShortDate(item.closedEarlyDate ?? null, lang),
                        )}
                      </p>
                      {item.resalePrice !== undefined && (
                        <p className="mt-0.5">
                          {t.selfDebtModal.resalePriceValue(
                            formatCurrency(item.resalePrice, currency, lang),
                          )}
                        </p>
                      )}
                      {existingView.realizedDailyCostRounded !== null && (
                        <p className="mt-0.5">
                          {t.selfDebtModal.realizedDailyCost}{' '}
                          <span className="font-semibold whitespace-nowrap text-ink-primary">
                            {formatCurrency(existingView.realizedDailyCostRounded, currency, lang)}
                            {t.common.perDay}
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
                      {t.selfDebtModal.reopenAsActive}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowCloseEarly((v) => !v)}
                      className="w-fit cursor-pointer rounded-full border border-border-hairline bg-surface px-3.5 py-1.5 text-[12px] font-medium text-ink-primary hover:bg-canvas"
                    >
                      {showCloseEarly
                        ? t.selfDebtModal.hideCloseEarly
                        : t.selfDebtModal.closeEarlyTrigger}
                    </button>

                    {showCloseEarly && (
                      <div className="flex flex-col gap-3 rounded-xl border border-border-hairline bg-canvas/50 p-3.5">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="sd-close-date"
                              className="mb-1 block text-[11px] font-medium text-ink-muted"
                            >
                              {t.selfDebtModal.closedDateLabel}
                            </label>
                            <input
                              id="sd-close-date"
                              type="date"
                              value={closedEarlyDate}
                              onChange={(e) => setClosedEarlyDate(e.target.value)}
                              className="w-full rounded-lg border border-border-hairline bg-elevated px-2.5 py-1.5 text-[12px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="sd-resale"
                              className="mb-1 block text-[11px] font-medium text-ink-muted"
                            >
                              {t.selfDebtModal.resaleOptionalLabel}
                            </label>
                            <div className="flex items-center rounded-lg border border-border-hairline bg-elevated px-2.5 py-1.5 focus-within:border-ink-slate">
                              <span className="mr-1 whitespace-nowrap text-[11px] text-ink-muted">
                                {currencySymbol}
                              </span>
                              <input
                                id="sd-resale"
                                type="text"
                                inputMode="decimal"
                                value={resaleInput}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) =>
                                  setResaleInput(formatLiveAmountString(e.target.value, lang))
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
                              {t.selfDebtModal.realizedDailyCost}{' '}
                              <span className="font-semibold whitespace-nowrap text-ink-primary">
                                {formatCurrency(
                                  closeEarlyPreview.realizedDailyCostRounded,
                                  currency,
                                  lang,
                                )}
                                {t.common.perDay}
                              </span>
                            </p>
                          )}

                        <button
                          type="button"
                          onClick={() => void handleMarkClosedEarly()}
                          className="w-fit cursor-pointer rounded-full bg-pill-active px-3.5 py-1.5 text-[12px] font-semibold text-pill-active-ink hover:opacity-90"
                        >
                          {t.selfDebtModal.markClosedEarly}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <ConfirmDeleteButton
                  label={t.selfDebtModal.deletePurchase}
                  confirmLabel={t.common.confirmDelete}
                  warning={t.selfDebtModal.deleteWarning}
                  onConfirm={handleDelete}
                />
              </section>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-border-hairline px-5 py-4">
            <Dialog.Close className="min-h-[44px] cursor-pointer rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-medium text-ink-primary hover:bg-subtle lg:min-h-[40px]">
              {t.common.cancel}
            </Dialog.Close>
            <button
              type="submit"
              form="self-debt-form"
              disabled={isSaving}
              className="min-h-[44px] cursor-pointer rounded-full bg-cta-marigold px-5 py-2 text-[13px] font-semibold text-ink-on-bright transition-colors hover:bg-cta-marigold-hover disabled:opacity-50 lg:min-h-[40px]"
            >
              {isSaving
                ? t.common.saving
                : isEdit
                  ? t.selfDebtModal.saveChanges
                  : t.selfDebtModal.addPurchaseBtn}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
