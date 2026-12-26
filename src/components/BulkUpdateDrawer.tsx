import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Plus, X } from 'lucide-react';
import { DEFAULT_CURRENCY, getCurrencySymbol } from '../engine/currency';
import { isValidISODate, todayISODate } from '../engine/dates';
import { MAX_SNAPSHOT_NOTE_LENGTH } from '../engine/schema';
import { LIQUIDITY_TIERS, type Account, type Snapshot } from '../engine/types';
import { computeWealthSummary, getSnapshotNote } from '../engine/wealth';
import {
  formatCurrency,
  formatShortDate,
  formatSignedCurrency,
  getTierMeta,
} from '../lib/format';
import {
  formatAmountInput,
  formatLiveAmountString,
  parseAmountInput,
} from '../lib/idrInput';
import { useFinerraStore, type BulkBalanceUpdateEntry } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';

interface BulkUpdateDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenAddAccount: () => void;
}

export const BulkUpdateDrawer: React.FC<BulkUpdateDrawerProps> = ({
  open,
  onOpenChange,
  onOpenAddAccount,
}) => {
  const { lang, t } = useI18n();
  const accounts = useFinerraStore((s) => s.data.accounts);
  const snapshots = useFinerraStore((s) => s.data.snapshots);
  const currency = useFinerraStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);
  const currencySymbol = getCurrencySymbol(currency);
  const bulkUpdateBalances = useFinerraStore((s) => s.bulkUpdateBalances);
  const pushToast = useFinerraStore((s) => s.pushToast);

  const [snapshotDate, setSnapshotDate] = useState<string>(() => todayISODate());
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const saveButtonRef = useRef<HTMLButtonElement | null>(null);
  const prevLangRef = useRef(lang);

  const today = todayISODate();

  const summary = useMemo(
    () => computeWealthSummary(accounts, snapshots, today),
    [accounts, snapshots, today],
  );

  const snapshotsForDateMap = useMemo(() => {
    const map = new Map<string, Snapshot>();
    for (const snap of snapshots) {
      if (snap.date === snapshotDate) {
        map.set(snap.accountId, snap);
      }
    }
    return map;
  }, [snapshots, snapshotDate]);
  const snapshotsForDateMapRef = useRef(snapshotsForDateMap);
  snapshotsForDateMapRef.current = snapshotsForDateMap;

  // Ordered accounts grouped by liquidity tier (matching visual order)
  const orderedGroups = useMemo(() => {
    return LIQUIDITY_TIERS.map((tier) => ({
      tier,
      meta: getTierMeta(tier, lang),
      views: summary.byTier[tier].accounts,
    }));
  }, [summary, lang]);

  const orderedAccountIds = useMemo(() => {
    const ids: string[] = [];
    for (const group of orderedGroups) {
      for (const view of group.views) {
        ids.push(view.account.id);
      }
    }
    return ids;
  }, [orderedGroups]);

  const baselineMap = useMemo(() => {
    const map = new Map<string, { account: Account; balance: number; updatedAt: string | null }>();
    for (const group of orderedGroups) {
      for (const view of group.views) {
        map.set(view.account.id, {
          account: view.account,
          balance: view.balance,
          updatedAt: view.updatedAt,
        });
      }
    }
    return map;
  }, [orderedGroups]);

  useEffect(() => {
    if (!open) return;
    const todayStr = todayISODate();
    const nextDrafts: Record<string, string> = {};
    const nextNoteDrafts: Record<string, string> = {};
    for (const group of orderedGroups) {
      for (const view of group.views) {
        nextDrafts[view.account.id] = formatAmountInput(view.balance, lang);
        const snapForToday = snapshots.find(
          (s) => s.accountId === view.account.id && s.date === todayStr,
        );
        nextNoteDrafts[view.account.id] = snapForToday
          ? (getSnapshotNote(snapForToday) ?? '')
          : '';
      }
    }
    setDrafts(nextDrafts);
    setNoteDrafts(nextNoteDrafts);
    setSnapshotDate(todayStr);
    setIsSaving(false);
    prevLangRef.current = lang;
  }, [open]);

  // Pre-populate notes when snapshotDate changes while drawer is open
  // without wiping in-progress balance edits.
  useEffect(() => {
    if (!open) return;
    const dateMap = snapshotsForDateMapRef.current;
    const nextNoteDrafts: Record<string, string> = {};
    for (const id of orderedAccountIds) {
      const snap = dateMap.get(id);
      nextNoteDrafts[id] = snap ? (getSnapshotNote(snap) ?? '') : '';
    }
    setNoteDrafts(nextNoteDrafts);
  }, [open, snapshotDate]);

  // Reformat existing draft strings if user switches language while drawer is open
  useEffect(() => {
    if (!open) {
      prevLangRef.current = lang;
      return;
    }
    if (prevLangRef.current === lang) return;
    const oldLang = prevLangRef.current;
    prevLangRef.current = lang;
    setDrafts((prev) => {
      const next: Record<string, string> = {};
      for (const [key, raw] of Object.entries(prev)) {
        const parsed = parseAmountInput(raw, oldLang);
        next[key] = parsed === null ? '' : formatAmountInput(parsed, lang);
      }
      return next;
    });
  }, [open, lang]);

  useEffect(() => {
    if (!open) return;
    inputRefs.current.length = orderedAccountIds.length;
    setDrafts((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const group of orderedGroups) {
        for (const view of group.views) {
          if (!(view.account.id in next)) {
            next[view.account.id] = formatAmountInput(view.balance, lang);
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
    setNoteDrafts((prev) => {
      let changed = false;
      const next = { ...prev };
      const dateMap = snapshotsForDateMapRef.current;
      for (const group of orderedGroups) {
        for (const view of group.views) {
          if (!(view.account.id in next)) {
            const snap = dateMap.get(view.account.id);
            next[view.account.id] = snap ? (getSnapshotNote(snap) ?? '') : '';
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, [open, orderedGroups, orderedAccountIds.length, lang]);

  const { changedEntries, projectedTotal, projectedDelta, tierTotals } = useMemo(() => {
    const entries: BulkBalanceUpdateEntry[] = [];
    let total = 0;
    const byTier: Record<(typeof LIQUIDITY_TIERS)[number], number> = {
      full_liquid: 0,
      semi_liquid: 0,
      non_liquid: 0,
    };

    for (const group of orderedGroups) {
      for (const view of group.views) {
        const raw = drafts[view.account.id];
        const parsed = raw !== undefined ? parseAmountInput(raw, lang) : view.balance;
        const effective = parsed !== null ? parsed : view.balance;
        total += effective;
        byTier[group.tier] += effective;

        const existingSnapForDate = snapshotsForDateMap.get(view.account.id);
        const existingNote = existingSnapForDate
          ? (getSnapshotNote(existingSnapForDate) ?? '')
          : '';
        const trimmedNote = (noteDrafts[view.account.id] ?? '')
          .trim()
          .slice(0, MAX_SNAPSHOT_NOTE_LENGTH);

        const balanceChanged = parsed !== null && parsed !== view.balance;
        const noteChanged = trimmedNote !== existingNote;

        if (balanceChanged || noteChanged) {
          entries.push({
            accountId: view.account.id,
            balance: effective,
            note: trimmedNote || null,
          });
        }
      }
    }

    return {
      changedEntries: entries,
      projectedTotal: total,
      projectedDelta: total - summary.total,
      tierTotals: byTier,
    };
  }, [drafts, noteDrafts, orderedGroups, snapshotsForDateMap, summary.total, lang]);

  const dateValid = isValidISODate(snapshotDate);
  const canSave = !isSaving && dateValid && changedEntries.length > 0;

  const handleSave = async () => {
    if (!canSave) return;
    setIsSaving(true);
    try {
      await bulkUpdateBalances(changedEntries, snapshotDate);
      pushToast(t.bulkDrawer.updatedToast(changedEntries.length), 'success');
      onOpenChange(false);
    } catch {
      pushToast(t.bulkDrawer.saveFailedToast, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDrawerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSave();
    }
  };

  const handleInputKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
  ) => {
    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      const next = inputRefs.current[index + 1];
      if (next) {
        next.focus();
        next.select();
      } else {
        saveButtonRef.current?.focus();
      }
    }
  };

  const deltaColor =
    projectedDelta > 0
      ? 'text-delta-up'
      : projectedDelta < 0
        ? 'text-delta-down'
        : 'text-ink-muted';

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 dark:bg-black/50" />
        <Dialog.Content
          onKeyDown={handleDrawerKeyDown}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[560px] flex-col border-l border-border-hairline bg-surface outline-none"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="text-[16px] font-semibold text-ink-primary">
                {t.bulkDrawer.title}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-ink-muted">
                {t.bulkDrawer.description}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t.bulkDrawer.closeAria}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>

          {/* Snapshot Date Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline bg-canvas/50 px-5 py-3">
            <label
              htmlFor="bulk-snapshot-date"
              className="text-[12px] font-medium text-ink-muted"
            >
              {t.bulkDrawer.snapshotDate}
            </label>
            <input
              id="bulk-snapshot-date"
              type="date"
              value={snapshotDate}
              onChange={(e) => setSnapshotDate(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border-hairline bg-elevated px-3 py-1.5 text-[13px] font-medium text-ink-primary tabular-nums focus-visible:outline-2 focus-visible:outline-ink-slate lg:min-h-[40px]"
            />
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {orderedAccountIds.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-hairline px-6 py-10 text-center">
                <p className="text-[13px] text-ink-muted">{t.bulkDrawer.emptyPrompt}</p>
                <button
                  type="button"
                  onClick={onOpenAddAccount}
                  className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full bg-cta-marigold px-4 py-2 text-[13px] font-semibold text-ink-on-bright hover:bg-cta-marigold-hover lg:min-h-[40px]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t.bulkDrawer.addAccount}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {orderedGroups.map((group) => {
                  if (group.views.length === 0) return null;
                  return (
                    <section key={group.tier} aria-label={group.meta.label}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h3 className="inline-flex items-center gap-2 text-[12px] font-semibold text-ink-primary">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: group.meta.fill }}
                            aria-hidden="true"
                          />
                          {group.meta.label}
                        </h3>
                        <span className="text-[12px] font-medium whitespace-nowrap text-ink-muted tabular-nums">
                          {formatCurrency(tierTotals[group.tier], currency, lang)}
                        </span>
                      </div>

                      <div className="divide-y divide-border-hairline overflow-hidden rounded-xl border border-border-hairline">
                        {group.views.map((view) => {
                          const idx = orderedAccountIds.indexOf(view.account.id);
                          const draftValue = drafts[view.account.id] ?? '';
                          const parsed = parseAmountInput(draftValue, lang);
                          const base = baselineMap.get(view.account.id);
                          const rowDelta =
                            parsed !== null && base ? parsed - base.balance : 0;

                          return (
                            <div
                              key={view.account.id}
                              className="flex flex-col gap-2 bg-surface px-3.5 py-3"
                            >
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                  <label
                                    htmlFor={`bulk-input-${view.account.id}`}
                                    className="block truncate text-[13px] font-medium text-ink-primary"
                                  >
                                    {view.account.name}
                                  </label>
                                  <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                                    {t.bulkDrawer.prevMeta(
                                      formatCurrency(view.balance, currency, lang),
                                      formatShortDate(view.updatedAt, lang),
                                    )}
                                  </p>
                                </div>

                                <div className="flex flex-col items-end gap-1 sm:shrink-0">
                                  <div className="flex min-h-[44px] w-full items-center rounded-xl border border-border-hairline bg-elevated px-3 py-1.5 focus-within:border-ink-slate sm:w-[215px] lg:min-h-[40px]">
                                    <span className="mr-1.5 whitespace-nowrap text-[12px] font-medium text-ink-muted select-none">
                                      {currencySymbol}
                                    </span>
                                    <input
                                      ref={(el) => {
                                        inputRefs.current[idx] = el;
                                      }}
                                      id={`bulk-input-${view.account.id}`}
                                      type="text"
                                      inputMode="decimal"
                                      value={draftValue}
                                      onFocus={(e) => e.currentTarget.select()}
                                      onChange={(e) => {
                                        const formatted = formatLiveAmountString(
                                          e.target.value,
                                          lang,
                                        );
                                        setDrafts((prev) => ({
                                          ...prev,
                                          [view.account.id]: formatted,
                                        }));
                                      }}
                                      onKeyDown={(e) => handleInputKeyDown(e, idx)}
                                      placeholder="0"
                                      className="w-full bg-transparent text-right text-[14px] font-medium text-ink-primary tabular-nums outline-none"
                                    />
                                  </div>
                                  {rowDelta !== 0 && (
                                    <span
                                      className={`text-[11px] font-medium whitespace-nowrap tabular-nums ${
                                        rowDelta > 0 ? 'text-delta-up' : 'text-delta-down'
                                      }`}
                                    >
                                      {formatSignedCurrency(rowDelta, currency, lang)}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <input
                                id={`bulk-note-${view.account.id}`}
                                type="text"
                                maxLength={MAX_SNAPSHOT_NOTE_LENGTH}
                                aria-label={t.bulkDrawer.noteAria(view.account.name)}
                                value={noteDrafts[view.account.id] ?? ''}
                                onChange={(e) =>
                                  setNoteDrafts((prev) => ({
                                    ...prev,
                                    [view.account.id]: e.target.value,
                                  }))
                                }
                                placeholder={t.bulkDrawer.notePlaceholder}
                                className="w-full rounded-lg border border-border-hairline bg-canvas/50 px-2.5 py-1.5 text-[12px] text-ink-primary placeholder:text-ink-muted/70 outline-none focus:border-ink-slate dark:bg-elevated/60"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>

          {orderedAccountIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline bg-canvas/40 px-5 py-2.5">
              <span className="text-[12px] text-ink-muted">{t.bulkDrawer.openedNewAccount}</span>
              <button
                type="button"
                onClick={onOpenAddAccount}
                className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-3 py-1 text-[12px] font-medium text-ink-primary transition-colors hover:bg-canvas"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.bulkDrawer.addNewAccount}</span>
              </button>
            </div>
          )}

          {/* Sticky Footer */}
          <div className="border-t border-border-hairline bg-surface px-5 py-4">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-ink-muted">
                  {t.bulkDrawer.projectedTotal}
                </p>
                <p className="mt-0.5 text-[18px] sm:text-[20px] font-bold tracking-[-0.02em] whitespace-nowrap text-ink-primary tabular-nums">
                  {formatCurrency(projectedTotal, currency, lang)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-ink-muted">{t.bulkDrawer.change}</p>
                <p className={`mt-0.5 text-[13px] sm:text-[14px] font-semibold whitespace-nowrap tabular-nums ${deltaColor}`}>
                  {changedEntries.length === 0
                    ? t.bulkDrawer.noChanges
                    : formatSignedCurrency(projectedDelta, currency, lang)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="hidden text-[11px] text-ink-muted md:inline">
                {t.bulkDrawer.shortcutHint}
              </span>
              <div className="ml-auto flex items-center gap-2">
                <Dialog.Close className="min-h-[44px] cursor-pointer rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-subtle lg:min-h-[40px]">
                  {t.common.cancel}
                </Dialog.Close>
                <button
                  ref={saveButtonRef}
                  type="button"
                  disabled={!canSave}
                  onClick={() => void handleSave()}
                  className="min-h-[44px] cursor-pointer rounded-full bg-cta-marigold px-5 py-2 text-[13px] font-semibold text-ink-on-bright transition-colors hover:bg-cta-marigold-hover disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-[40px]"
                >
                  {isSaving ? t.common.saving : t.bulkDrawer.saveBalances}
                </button>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
