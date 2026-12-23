import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Plus, X } from 'lucide-react';
import { isValidISODate, todayISODate } from '../engine/dates';
import { LIQUIDITY_TIERS, type Account } from '../engine/types';
import { computeWealthSummary } from '../engine/wealth';
import { formatIDR, formatShortDate, formatSignedIDR, TIER_META } from '../lib/format';
import { formatIdrInput, formatLiveIdrString, parseIdrInput } from '../lib/idrInput';
import { useFinansStore, type BulkBalanceUpdateEntry } from '../store/useFinansStore';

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
  const accounts = useFinansStore((s) => s.data.accounts);
  const snapshots = useFinansStore((s) => s.data.snapshots);
  const bulkUpdateBalances = useFinansStore((s) => s.bulkUpdateBalances);
  const pushToast = useFinansStore((s) => s.pushToast);

  const [snapshotDate, setSnapshotDate] = useState<string>(() => todayISODate());
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const saveButtonRef = useRef<HTMLButtonElement | null>(null);

  const today = todayISODate();

  const summary = useMemo(
    () => computeWealthSummary(accounts, snapshots, today),
    [accounts, snapshots, today],
  );

  // Ordered accounts grouped by liquidity tier (matching visual order)
  const orderedGroups = useMemo(() => {
    return LIQUIDITY_TIERS.map((tier) => ({
      tier,
      meta: TIER_META[tier],
      views: summary.byTier[tier].accounts,
    }));
  }, [summary]);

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
    const nextDrafts: Record<string, string> = {};
    for (const group of orderedGroups) {
      for (const view of group.views) {
        nextDrafts[view.account.id] = formatIdrInput(view.balance);
      }
    }
    setDrafts(nextDrafts);
    setSnapshotDate(todayISODate());
    setIsSaving(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    inputRefs.current.length = orderedAccountIds.length;
    setDrafts((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const group of orderedGroups) {
        for (const view of group.views) {
          if (!(view.account.id in next)) {
            next[view.account.id] = formatIdrInput(view.balance);
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, [open, orderedGroups, orderedAccountIds.length]);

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
        const parsed = raw !== undefined ? parseIdrInput(raw) : view.balance;
        const effective = parsed !== null ? parsed : view.balance;
        total += effective;
        byTier[group.tier] += effective;
        if (parsed !== null && parsed !== view.balance) {
          entries.push({ accountId: view.account.id, balance: parsed });
        }
      }
    }

    return {
      changedEntries: entries,
      projectedTotal: total,
      projectedDelta: total - summary.total,
      tierTotals: byTier,
    };
  }, [drafts, orderedGroups, summary.total]);

  const dateValid = isValidISODate(snapshotDate);
  const canSave = !isSaving && dateValid && changedEntries.length > 0;

  const handleSave = async () => {
    if (!canSave) return;
    setIsSaving(true);
    try {
      await bulkUpdateBalances(changedEntries, snapshotDate);
      const count = changedEntries.length;
      pushToast(`Updated ${count} ${count === 1 ? 'balance' : 'balances'}.`, 'success');
      onOpenChange(false);
    } catch {
      pushToast('Could not save balance updates.', 'error');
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
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25" />
        <Dialog.Content
          onKeyDown={handleDrawerKeyDown}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[520px] flex-col border-l border-border-hairline bg-surface outline-none"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="text-[16px] font-semibold text-ink-primary">
                Update balances
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-ink-muted">
                Enter current balances for any accounts you want to snapshot.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close update balances drawer"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-muted transition-colors hover:bg-canvas hover:text-ink-primary"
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
              Snapshot date
            </label>
            <input
              id="bulk-snapshot-date"
              type="date"
              value={snapshotDate}
              onChange={(e) => setSnapshotDate(e.target.value)}
              className="rounded-xl border border-border-hairline bg-surface px-3 py-1.5 text-[13px] font-medium text-ink-primary tabular-nums focus-visible:outline-2 focus-visible:outline-ink-slate"
            />
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {orderedAccountIds.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-hairline px-6 py-10 text-center">
                <p className="text-[13px] text-ink-muted">
                  Add your first account to start recording balances.
                </p>
                <button
                  type="button"
                  onClick={onOpenAddAccount}
                  className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-cta-marigold px-4 py-2 text-[13px] font-semibold text-ink-primary hover:bg-[#eab024]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add account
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
                        <span className="text-[12px] font-medium text-ink-muted tabular-nums">
                          {formatIDR(tierTotals[group.tier])}
                        </span>
                      </div>

                      <div className="divide-y divide-border-hairline overflow-hidden rounded-xl border border-border-hairline">
                        {group.views.map((view) => {
                          const idx = orderedAccountIds.indexOf(view.account.id);
                          const draftValue = drafts[view.account.id] ?? '';
                          const parsed = parseIdrInput(draftValue);
                          const base = baselineMap.get(view.account.id);
                          const rowDelta =
                            parsed !== null && base ? parsed - base.balance : 0;

                          return (
                            <div
                              key={view.account.id}
                              className="flex flex-col gap-2 bg-surface px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <label
                                  htmlFor={`bulk-input-${view.account.id}`}
                                  className="block truncate text-[13px] font-medium text-ink-primary"
                                >
                                  {view.account.name}
                                </label>
                                <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                                  Prev {formatIDR(view.balance)} ·{' '}
                                  {formatShortDate(view.updatedAt)}
                                </p>
                              </div>

                              <div className="flex flex-col items-end gap-1 sm:shrink-0">
                                <div className="flex w-full items-center rounded-xl border border-border-hairline bg-canvas/40 px-3 py-1.5 focus-within:border-ink-slate focus-within:bg-surface sm:w-[190px]">
                                  <span className="mr-1.5 text-[12px] font-medium text-ink-muted select-none">
                                    Rp
                                  </span>
                                  <input
                                    ref={(el) => {
                                      inputRefs.current[idx] = el;
                                    }}
                                    id={`bulk-input-${view.account.id}`}
                                    type="text"
                                    inputMode="numeric"
                                    value={draftValue}
                                    onFocus={(e) => e.currentTarget.select()}
                                    onChange={(e) => {
                                      const formatted = formatLiveIdrString(e.target.value);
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
                                    className={`text-[11px] font-medium tabular-nums ${
                                      rowDelta > 0 ? 'text-delta-up' : 'text-delta-down'
                                    }`}
                                  >
                                    {formatSignedIDR(rowDelta)}
                                  </span>
                                )}
                              </div>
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
              <span className="text-[12px] text-ink-muted">Opened a new account?</span>
              <button
                type="button"
                onClick={onOpenAddAccount}
                className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-3 py-1 text-[12px] font-medium text-ink-primary transition-colors hover:bg-canvas"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Add new account</span>
              </button>
            </div>
          )}

          {/* Sticky Footer */}
          <div className="border-t border-border-hairline bg-surface px-5 py-4">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-ink-muted">Projected total</p>
                <p className="mt-0.5 text-[20px] font-bold tracking-[-0.02em] text-ink-primary tabular-nums">
                  {formatIDR(projectedTotal)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-ink-muted">Change</p>
                <p className={`mt-0.5 text-[14px] font-semibold tabular-nums ${deltaColor}`}>
                  {changedEntries.length === 0
                    ? 'No changes'
                    : formatSignedIDR(projectedDelta)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="hidden text-[11px] text-ink-muted md:inline">
                Enter next · Ctrl/Cmd+Enter save
              </span>
              <div className="ml-auto flex items-center gap-2">
                <Dialog.Close
                  className="cursor-pointer rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-canvas"
                >
                  Cancel
                </Dialog.Close>
                <button
                  ref={saveButtonRef}
                  type="button"
                  disabled={!canSave}
                  onClick={() => void handleSave()}
                  className="cursor-pointer rounded-full bg-cta-marigold px-5 py-2 text-[13px] font-semibold text-ink-primary transition-colors hover:bg-[#eab024] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSaving ? 'Saving…' : 'Save balances'}
                </button>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
