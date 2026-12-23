import React, { useMemo, useState } from 'react';
import { Pencil, Plus, RotateCcw } from 'lucide-react';
import { todayISODate } from '../engine/dates';
import { computeSelfDebtTotals, evaluateSelfDebtItems } from '../engine/selfDebt';
import type { SelfDebtItem, SelfDebtStatus } from '../engine/types';
import { PrivacyValue } from '../components/PrivacyValue';
import { formatIDR, formatPercent, formatShortDate } from '../lib/format';
import { useFinansStore } from '../store/useFinansStore';

interface SelfDebtPageProps {
  onOpenAddPurchase?: () => void;
  onEditPurchase?: (item: SelfDebtItem) => void;
}

export const SelfDebtPage: React.FC<SelfDebtPageProps> = ({
  onOpenAddPurchase,
  onEditPurchase,
}) => {
  const selfDebtItems = useFinansStore((s) => s.data.selfDebtItems);
  const reopenSelfDebt = useFinansStore((s) => s.reopenSelfDebt);
  const pushToast = useFinansStore((s) => s.pushToast);

  const [filter, setFilter] = useState<SelfDebtStatus>('active');
  const today = todayISODate();

  const views = useMemo(
    () => evaluateSelfDebtItems(selfDebtItems, today),
    [selfDebtItems, today],
  );
  const totals = useMemo(() => computeSelfDebtTotals(views), [views]);

  const effectiveFilter: SelfDebtStatus =
    filter === 'closed_early' && totals.closedEarlyCount === 0 ? 'active' : filter;

  const filteredViews = useMemo(() => {
    const list = views.filter((v) => v.status === effectiveFilter);
    return list.sort((a, b) => {
      if (effectiveFilter === 'active') {
        if (b.rawMonthlyBurn !== a.rawMonthlyBurn) return b.rawMonthlyBurn - a.rawMonthlyBurn;
        return a.item.name.localeCompare(b.item.name);
      }
      return b.item.boughtDate.localeCompare(a.item.boughtDate);
    });
  }, [views, effectiveFilter]);

  const filteredTotals = useMemo(() => {
    if (effectiveFilter === 'active') {
      return {
        price: totals.activePurchaseValue,
        remaining: totals.remainingSelfDebt,
        monthlyBurn: totals.monthlyBurn,
        dailyBurn: totals.dailyBurn,
      };
    }
    let price = 0;
    let rawMonthly = 0;
    let rawDaily = 0;
    for (const v of filteredViews) {
      price += v.item.purchasePrice;
      rawMonthly += v.rawMonthlyBurn;
      rawDaily += v.rawDailyBurn;
    }
    return {
      price,
      remaining: 0,
      monthlyBurn: Math.round(rawMonthly),
      dailyBurn: Math.round(rawDaily),
    };
  }, [effectiveFilter, filteredViews, totals]);

  const handleReopen = async (itemId: string, name: string) => {
    try {
      await reopenSelfDebt(itemId);
      pushToast(`Reopened ${name} as active.`, 'success');
    } catch {
      pushToast(`Could not reopen ${name}.`, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Self-Debt Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-semibold tracking-[-0.01em] text-ink-primary md:text-[20px]">
            Self-Debt
          </h1>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            Track cash purchases, daily payoff progress, and monthly burn.
          </p>
        </div>
      </div>

      {/* 4 Full-Amount KPI Cards */}
      <section
        aria-label="Self-debt totals"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">Remaining self-debt</h2>
          <p className="mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] text-ink-primary md:text-[26px]">
            <PrivacyValue>{formatIDR(totals.remainingSelfDebt)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted tabular-nums">
            {totals.activeCount} active {totals.activeCount === 1 ? 'item' : 'items'}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">Active purchase value</h2>
          <p className="mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] text-ink-primary md:text-[26px]">
            <PrivacyValue>{formatIDR(totals.activePurchaseValue)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">Original total price</p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">Monthly burn</h2>
          <p className="mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] text-debt-walnut md:text-[26px]">
            <PrivacyValue>{formatIDR(totals.monthlyBurn)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">30-day equivalent</p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">Daily burn</h2>
          <p className="mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] text-ink-primary md:text-[26px]">
            <PrivacyValue>{formatIDR(totals.dailyBurn)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">Linear daily countdown</p>
        </div>
      </section>

      {/* Toolbar + Ledger */}
      <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
        <div className="flex flex-col gap-3 pb-4 md:flex-row md:items-center md:justify-between">
          <div
            role="group"
            aria-label="Filter self-debt items"
            className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-border-hairline bg-canvas p-0.5"
          >
            <button
              type="button"
              aria-pressed={effectiveFilter === 'active'}
              onClick={() => setFilter('active')}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium tabular-nums transition-colors ${
                effectiveFilter === 'active'
                  ? 'bg-ink-slate text-white'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Active debt ({totals.activeCount})
            </button>
            <button
              type="button"
              aria-pressed={effectiveFilter === 'paid_off'}
              onClick={() => setFilter('paid_off')}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium tabular-nums transition-colors ${
                effectiveFilter === 'paid_off'
                  ? 'bg-ink-slate text-white'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Paid off ({totals.paidOffCount})
            </button>
            {totals.closedEarlyCount > 0 && (
              <button
                type="button"
                aria-pressed={effectiveFilter === 'closed_early'}
                onClick={() => setFilter('closed_early')}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium tabular-nums transition-colors ${
                  effectiveFilter === 'closed_early'
                    ? 'bg-ink-slate text-white'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                Closed early ({totals.closedEarlyCount})
              </button>
            )}
          </div>

          <p className="inline-flex items-center gap-2 text-[12px] font-medium text-ink-muted">
            <span
              className="h-2 w-2 rounded-full bg-debt-walnut"
              aria-hidden="true"
            />
            Counts down automatically every day
          </p>
        </div>

        {filteredViews.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline p-8 text-center">
            <p className="text-[13px] font-medium text-ink-primary">
              {effectiveFilter === 'active'
                ? 'No active self-debt purchases yet.'
                : effectiveFilter === 'paid_off'
                  ? 'No paid off purchases yet.'
                  : 'No closed early purchases.'}
            </p>
            {effectiveFilter === 'active' && (
              <>
                <p className="mt-1 max-w-[360px] text-[12px] text-ink-muted">
                  Track cash purchases that count down automatically every day.
                </p>
                {onOpenAddPurchase && (
                  <button
                    type="button"
                    onClick={onOpenAddPurchase}
                    className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add your first purchase
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <>
            {/* Desktop 7-Column Full-Amount Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-border-hairline md:block">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border-hairline bg-canvas text-[11px] font-medium text-ink-muted">
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Item
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium whitespace-nowrap">
                      Bought date
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-medium whitespace-nowrap"
                    >
                      Price
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-medium whitespace-nowrap"
                    >
                      Remaining
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-medium whitespace-nowrap"
                    >
                      Monthly burn
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-medium whitespace-nowrap"
                    >
                      Daily burn
                    </th>
                    <th scope="col" className="min-w-[190px] px-4 py-2.5 font-medium">
                      Progress
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {filteredViews.map((view) => {
                    const clampedPct = Math.max(0, Math.min(100, view.paidOffPercent));
                    return (
                      <tr key={view.item.id} className="hover:bg-canvas/50">
                        <td className="px-4 py-3">
                          {onEditPurchase ? (
                            <button
                              type="button"
                              onClick={() => onEditPurchase(view.item)}
                              className="group inline-flex cursor-pointer items-center gap-1.5 text-left font-medium text-ink-primary hover:underline"
                            >
                              <span>{view.item.name}</span>
                              <Pencil
                                className="h-3 w-3 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                                aria-hidden="true"
                              />
                            </button>
                          ) : (
                            <p className="font-medium text-ink-primary">{view.item.name}</p>
                          )}
                          {view.item.category && (
                            <p className="text-[11px] text-ink-muted">{view.item.category}</p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-ink-muted tabular-nums whitespace-nowrap">
                          {formatShortDate(view.item.boughtDate)}
                        </td>
                        <td className="px-3 py-3 text-right text-ink-primary tabular-nums whitespace-nowrap">
                          <PrivacyValue>{formatIDR(view.item.purchasePrice)}</PrivacyValue>
                        </td>
                        <td className="px-3 py-3 text-right font-medium text-ink-primary tabular-nums whitespace-nowrap">
                          <PrivacyValue>{formatIDR(view.remainingAmount)}</PrivacyValue>
                        </td>
                        <td className="px-3 py-3 text-right font-medium text-debt-walnut tabular-nums whitespace-nowrap">
                          <PrivacyValue>{formatIDR(view.monthlyBurn)}</PrivacyValue>
                        </td>
                        <td className="px-3 py-3 text-right text-ink-muted tabular-nums whitespace-nowrap">
                          <PrivacyValue>{formatIDR(view.dailyBurn)}</PrivacyValue>
                        </td>
                        <td className="px-4 py-3">
                          {view.status === 'active' && (
                            <div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                                <div
                                  className="h-full rounded-full bg-debt-walnut"
                                  style={{ width: `${clampedPct}%` }}
                                />
                              </div>
                              <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
                                <span>{formatPercent(view.paidOffPercent)} paid off</span>
                                <span className="font-medium text-ink-primary">
                                  {view.remainingMonthsLabel}
                                </span>
                              </div>
                            </div>
                          )}

                          {view.status === 'paid_off' && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                                Paid off
                              </span>
                              {view.bonusDays > 0 && (
                                <span className="text-[11px] text-ink-muted tabular-nums">
                                  +{view.bonusDays} bonus d
                                </span>
                              )}
                            </div>
                          )}

                          {view.status === 'closed_early' && (
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-medium text-ink-muted tabular-nums">
                                  Closed {formatShortDate(view.item.closedEarlyDate ?? null)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleReopen(view.item.id, view.item.name)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-primary hover:bg-canvas"
                                >
                                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                  Reopen as active
                                </button>
                              </div>
                              {view.realizedDailyCostRounded !== null && (
                                <span className="text-[11px] text-ink-muted tabular-nums">
                                  Realized:{' '}
                                  <PrivacyValue className="font-medium text-ink-primary">
                                    {formatIDR(view.realizedDailyCostRounded)}/day
                                  </PrivacyValue>
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border-hairline bg-canvas/60 font-semibold text-ink-primary">
                    <td className="px-4 py-2.5" colSpan={2}>
                      Total ({filteredViews.length})
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      <PrivacyValue>{formatIDR(filteredTotals.price)}</PrivacyValue>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      <PrivacyValue>{formatIDR(filteredTotals.remaining)}</PrivacyValue>
                    </td>
                    <td className="px-3 py-2.5 text-right text-debt-walnut tabular-nums whitespace-nowrap">
                      <PrivacyValue>{formatIDR(filteredTotals.monthlyBurn)}</PrivacyValue>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      <PrivacyValue>{formatIDR(filteredTotals.dailyBurn)}</PrivacyValue>
                    </td>
                    <td className="px-4 py-2.5 text-[11px] font-medium text-ink-muted">
                      {effectiveFilter === 'active' ? '30-day equivalent' : '—'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="flex flex-col gap-3 md:hidden">
              {filteredViews.map((view) => {
                const clampedPct = Math.max(0, Math.min(100, view.paidOffPercent));
                return (
                  <article
                    key={view.item.id}
                    className="rounded-2xl border border-border-hairline bg-surface p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {onEditPurchase ? (
                          <button
                            type="button"
                            onClick={() => onEditPurchase(view.item)}
                            className="inline-flex max-w-full cursor-pointer items-center gap-1.5 text-left text-[14px] font-semibold text-ink-primary hover:underline"
                          >
                            <span className="truncate">{view.item.name}</span>
                            <Pencil className="h-3 w-3 shrink-0 text-ink-muted" aria-hidden="true" />
                          </button>
                        ) : (
                          <h3 className="truncate text-[14px] font-semibold text-ink-primary">
                            {view.item.name}
                          </h3>
                        )}
                        <p className="mt-0.5 text-[12px] text-ink-muted tabular-nums">
                          Bought {formatShortDate(view.item.boughtDate)}
                        </p>
                      </div>
                      {view.status === 'paid_off' && (
                        <span className="shrink-0 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#065F46]">
                          Paid off
                        </span>
                      )}
                      {view.status === 'active' && (
                        <span className="shrink-0 text-[12px] font-semibold text-ink-primary tabular-nums">
                          {view.remainingMonthsLabel}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5 text-[12px]">
                      <div>
                        <p className="text-ink-muted">Price</p>
                        <p className="font-medium text-ink-primary">
                          <PrivacyValue>{formatIDR(view.item.purchasePrice)}</PrivacyValue>
                        </p>
                      </div>
                      <div>
                        <p className="text-ink-muted">Remaining</p>
                        <p className="font-semibold text-ink-primary">
                          <PrivacyValue>{formatIDR(view.remainingAmount)}</PrivacyValue>
                        </p>
                      </div>
                      <div>
                        <p className="text-ink-muted">Monthly burn</p>
                        <p className="font-semibold text-debt-walnut">
                          <PrivacyValue>{formatIDR(view.monthlyBurn)}</PrivacyValue>
                        </p>
                      </div>
                      <div>
                        <p className="text-ink-muted">Daily burn</p>
                        <p className="font-medium text-ink-primary">
                          <PrivacyValue>{formatIDR(view.dailyBurn)}</PrivacyValue>
                        </p>
                      </div>
                    </div>

                    {view.status === 'active' && (
                      <div className="mt-3">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                          <div
                            className="h-full rounded-full bg-debt-walnut"
                            style={{ width: `${clampedPct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
                          {formatPercent(view.paidOffPercent)} paid off
                        </p>
                      </div>
                    )}

                    {view.status === 'paid_off' && view.bonusDays > 0 && (
                      <p className="mt-2.5 text-[11px] text-ink-muted tabular-nums">
                        +{view.bonusDays} bonus days past refresh date
                      </p>
                    )}

                    {view.status === 'closed_early' && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-2.5">
                        <span className="text-[11px] text-ink-muted tabular-nums">
                          {view.realizedDailyCostRounded !== null ? (
                            <>
                              Realized{' '}
                              <PrivacyValue className="font-medium text-ink-primary">
                                {formatIDR(view.realizedDailyCostRounded)}/day
                              </PrivacyValue>
                            </>
                          ) : (
                            'Closed early'
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleReopen(view.item.id, view.item.name)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-primary hover:bg-canvas"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Reopen as active
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}

              <div className="rounded-2xl border border-border-hairline bg-canvas/70 p-4 text-[12px]">
                <p className="font-semibold text-ink-primary">
                  Total ({filteredViews.length})
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-ink-muted">Price</p>
                    <p className="font-semibold text-ink-primary">
                      <PrivacyValue>{formatIDR(filteredTotals.price)}</PrivacyValue>
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Remaining</p>
                    <p className="font-semibold text-ink-primary">
                      <PrivacyValue>{formatIDR(filteredTotals.remaining)}</PrivacyValue>
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Monthly burn</p>
                    <p className="font-semibold text-debt-walnut">
                      <PrivacyValue>{formatIDR(filteredTotals.monthlyBurn)}</PrivacyValue>
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Daily burn</p>
                    <p className="font-semibold text-ink-primary">
                      <PrivacyValue>{formatIDR(filteredTotals.dailyBurn)}</PrivacyValue>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
