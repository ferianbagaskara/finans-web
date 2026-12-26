import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Plus, RotateCcw } from 'lucide-react';
import { DEFAULT_CURRENCY, roundTo2 } from '../engine/currency';
import { todayISODate } from '../engine/dates';
import { computeSelfDebtTotals, evaluateSelfDebtItems } from '../engine/selfDebt';
import {
  sortSelfDebtViews,
  toggleSortState,
  type SelfDebtSortKey,
  type SortState,
} from '../engine/sorting';
import type { SelfDebtItem, SelfDebtStatus } from '../engine/types';
import { PrivacyValue } from '../components/PrivacyValue';
import {
  formatCurrency,
  formatPercent,
  formatRemainingMonthsLabel,
  formatShortDate,
} from '../lib/format';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';

interface SelfDebtPageProps {
  onOpenAddPurchase?: () => void;
  onEditPurchase?: (item: SelfDebtItem) => void;
}

export const SelfDebtPage: React.FC<SelfDebtPageProps> = ({
  onOpenAddPurchase,
  onEditPurchase,
}) => {
  const { lang, t } = useI18n();
  const selfDebtItems = useFinerraStore((s) => s.data.selfDebtItems);
  const currency = useFinerraStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);
  const reopenSelfDebt = useFinerraStore((s) => s.reopenSelfDebt);
  const pushToast = useFinerraStore((s) => s.pushToast);

  const [filter, setFilter] = useState<SelfDebtStatus>('active');
  const [sort, setSort] = useState<SortState<SelfDebtSortKey> | null>(null);
  const today = todayISODate();

  const handleSort = (key: SelfDebtSortKey) => {
    setSort((prev) => toggleSortState(prev, key));
  };

  const renderSortIcon = (key: SelfDebtSortKey) => {
    if (!sort || sort.key !== key) {
      return <ArrowUpDown className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />;
    }
    return sort.direction === 'asc' ? (
      <ArrowUp className="h-3 w-3 shrink-0 text-ink-primary" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 shrink-0 text-ink-primary" aria-hidden="true" />
    );
  };

  const getAriaSort = (key: SelfDebtSortKey): 'none' | 'ascending' | 'descending' => {
    if (!sort || sort.key !== key) return 'none';
    return sort.direction === 'asc' ? 'ascending' : 'descending';
  };

  const views = useMemo(
    () => evaluateSelfDebtItems(selfDebtItems, today),
    [selfDebtItems, today],
  );
  const totals = useMemo(() => computeSelfDebtTotals(views), [views]);

  const effectiveFilter: SelfDebtStatus =
    filter === 'closed_early' && totals.closedEarlyCount === 0 ? 'active' : filter;

  const filteredViews = useMemo(() => {
    const list = views.filter((v) => v.status === effectiveFilter);
    return sortSelfDebtViews(list, sort, effectiveFilter);
  }, [views, effectiveFilter, sort]);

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
      price: roundTo2(price),
      remaining: 0,
      monthlyBurn: roundTo2(rawMonthly),
      dailyBurn: roundTo2(rawDaily),
    };
  }, [effectiveFilter, filteredViews, totals]);

  const handleReopen = async (itemId: string, name: string) => {
    try {
      await reopenSelfDebt(itemId);
      pushToast(t.selfDebt.reopenedToast(name), 'success');
    } catch {
      pushToast(t.selfDebt.reopenFailedToast(name), 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Self-Debt Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] leading-tight font-bold tracking-[-0.02em] text-ink-primary">
            {t.selfDebt.title}
          </h1>
          <p className="mt-0.5 text-[12px] text-ink-muted">{t.selfDebt.subtitle}</p>
        </div>
      </div>

      {/* 4 Full-Amount KPI Cards */}
      <section
        aria-label={t.selfDebt.totalsAria}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">
            {t.selfDebt.remainingSelfDebt}
          </h2>
          <p className="mt-2 text-[22px] leading-tight font-bold tracking-[-0.02em] text-ink-primary tabular-nums sm:text-[26px] lg:text-[22px] xl:text-[26px]">
            <PrivacyValue>
              {formatCurrency(totals.remainingSelfDebt, currency, lang)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted tabular-nums">
            {t.selfDebt.activeItemsCount(totals.activeCount)}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">
            {t.selfDebt.activePurchaseValue}
          </h2>
          <p className="mt-2 text-[22px] leading-tight font-bold tracking-[-0.02em] text-ink-primary tabular-nums sm:text-[26px] lg:text-[22px] xl:text-[26px]">
            <PrivacyValue>
              {formatCurrency(totals.activePurchaseValue, currency, lang)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">{t.selfDebt.originalTotalPrice}</p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">{t.selfDebt.monthlyBurn}</h2>
          <p className="mt-2 text-[22px] leading-tight font-bold tracking-[-0.02em] text-debt-walnut tabular-nums sm:text-[26px] lg:text-[22px] xl:text-[26px]">
            <PrivacyValue>{formatCurrency(totals.monthlyBurn, currency, lang)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">{t.common.thirtyDayEquivalent}</p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">{t.selfDebt.dailyBurn}</h2>
          <p className="mt-2 text-[22px] leading-tight font-bold tracking-[-0.02em] text-ink-primary tabular-nums sm:text-[26px] lg:text-[22px] xl:text-[26px]">
            <PrivacyValue>{formatCurrency(totals.dailyBurn, currency, lang)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">{t.selfDebt.linearCountdown}</p>
        </div>
      </section>

      {/* Toolbar + Ledger */}
      <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
        <div className="flex flex-col gap-3 pb-4 md:flex-row md:items-center md:justify-between">
          <div
            role="group"
            aria-label={t.selfDebt.filterAria}
            className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-border-hairline bg-subtle p-1"
          >
            <button
              type="button"
              aria-pressed={effectiveFilter === 'active'}
              onClick={() => setFilter('active')}
              className={`min-h-[36px] cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-semibold tabular-nums transition-colors lg:min-h-[34px] ${
                effectiveFilter === 'active'
                  ? 'bg-pill-active text-pill-active-ink'
                  : 'text-ink-muted-subtle hover:bg-elevated hover:text-ink-primary'
              }`}
            >
              {t.selfDebt.filterActive(totals.activeCount)}
            </button>
            <button
              type="button"
              aria-pressed={effectiveFilter === 'paid_off'}
              onClick={() => setFilter('paid_off')}
              className={`min-h-[36px] cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-semibold tabular-nums transition-colors lg:min-h-[34px] ${
                effectiveFilter === 'paid_off'
                  ? 'bg-pill-active text-pill-active-ink'
                  : 'text-ink-muted-subtle hover:bg-elevated hover:text-ink-primary'
              }`}
            >
              {t.selfDebt.filterPaidOff(totals.paidOffCount)}
            </button>
            {totals.closedEarlyCount > 0 && (
              <button
                type="button"
                aria-pressed={effectiveFilter === 'closed_early'}
                onClick={() => setFilter('closed_early')}
                className={`min-h-[36px] cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-semibold tabular-nums transition-colors lg:min-h-[34px] ${
                  effectiveFilter === 'closed_early'
                    ? 'bg-pill-active text-pill-active-ink'
                    : 'text-ink-muted-subtle hover:bg-elevated hover:text-ink-primary'
                }`}
              >
                {t.selfDebt.filterClosedEarly(totals.closedEarlyCount)}
              </button>
            )}
          </div>

          <p className="inline-flex items-center gap-2 text-[12px] font-medium text-ink-muted">
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-debt-walnut"
              aria-hidden="true"
            />
            {t.selfDebt.autoCountdown}
          </p>
        </div>

        {filteredViews.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline p-8 text-center">
            <p className="text-[13px] font-medium text-ink-primary">
              {effectiveFilter === 'active'
                ? t.selfDebt.emptyActiveTitle
                : effectiveFilter === 'paid_off'
                  ? t.selfDebt.emptyPaidOffTitle
                  : t.selfDebt.emptyClosedEarlyTitle}
            </p>
            {effectiveFilter === 'active' && (
              <>
                <p className="mt-1 max-w-[360px] text-[12px] text-ink-muted">
                  {t.selfDebt.emptyActiveDesc}
                </p>
                {onOpenAddPurchase && (
                  <button
                    type="button"
                    onClick={onOpenAddPurchase}
                    className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.selfDebt.addFirstPurchase}
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <>
            {/* Desktop 7-Column Full-Amount Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-border-hairline md:block">
              <table className="w-full border-collapse text-left text-[13px] xl:text-[14px]">
                <thead>
                  <tr className="border-b border-border-hairline bg-subtle text-[12px] font-medium text-ink-muted-subtle">
                    <th
                      scope="col"
                      aria-sort={getAriaSort('item')}
                      className="px-3.5 py-3 font-medium xl:px-4"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('item')}
                        className="inline-flex cursor-pointer items-center gap-1 font-medium text-ink-muted-subtle transition-colors hover:text-ink-primary"
                      >
                        <span>{t.selfDebt.colItem}</span>
                        {renderSortIcon('item')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={getAriaSort('boughtDate')}
                      className="px-2.5 py-3 font-medium whitespace-nowrap xl:px-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('boughtDate')}
                        className="inline-flex cursor-pointer items-center gap-1 font-medium whitespace-nowrap text-ink-muted-subtle transition-colors hover:text-ink-primary"
                      >
                        <span>{t.selfDebt.colBoughtDate}</span>
                        {renderSortIcon('boughtDate')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={getAriaSort('price')}
                      className="px-2.5 py-3 text-right font-medium whitespace-nowrap xl:px-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('price')}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1 font-medium whitespace-nowrap text-ink-muted-subtle transition-colors hover:text-ink-primary"
                      >
                        <span>{t.selfDebt.colPrice}</span>
                        {renderSortIcon('price')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={getAriaSort('remaining')}
                      className="px-2.5 py-3 text-right font-medium whitespace-nowrap xl:px-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('remaining')}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1 font-medium whitespace-nowrap text-ink-muted-subtle transition-colors hover:text-ink-primary"
                      >
                        <span>{t.selfDebt.colRemaining}</span>
                        {renderSortIcon('remaining')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={getAriaSort('monthlyBurn')}
                      className="px-2.5 py-3 text-right font-medium whitespace-nowrap xl:px-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('monthlyBurn')}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1 font-medium whitespace-nowrap text-ink-muted-subtle transition-colors hover:text-ink-primary"
                      >
                        <span>{t.selfDebt.colMonthlyBurn}</span>
                        {renderSortIcon('monthlyBurn')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={getAriaSort('dailyBurn')}
                      className="px-2.5 py-3 text-right font-medium whitespace-nowrap xl:px-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('dailyBurn')}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1 font-medium whitespace-nowrap text-ink-muted-subtle transition-colors hover:text-ink-primary"
                      >
                        <span>{t.selfDebt.colDailyBurn}</span>
                        {renderSortIcon('dailyBurn')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={getAriaSort('progress')}
                      className="min-w-[180px] px-3.5 py-3 font-medium xl:min-w-[200px] xl:px-4"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('progress')}
                        className="inline-flex cursor-pointer items-center gap-1 font-medium whitespace-nowrap text-ink-muted-subtle transition-colors hover:text-ink-primary"
                      >
                        <span>{t.selfDebt.colProgress}</span>
                        {renderSortIcon('progress')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {filteredViews.map((view) => {
                    const clampedPct = Math.max(0, Math.min(100, view.paidOffPercent));
                    return (
                      <tr key={view.item.id} className="h-[52px] transition-colors hover:bg-subtle/40">
                        <td className="px-3.5 py-3.5 xl:px-4">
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
                            <p className="text-[12px] text-ink-muted">{view.item.category}</p>
                          )}
                        </td>
                        <td className="px-2.5 py-3.5 text-ink-muted tabular-nums whitespace-nowrap xl:px-3">
                          {formatShortDate(view.item.boughtDate, lang)}
                        </td>
                        <td className="px-2.5 py-3.5 text-right text-ink-primary tabular-nums whitespace-nowrap xl:px-3">
                          <PrivacyValue>
                            {formatCurrency(view.item.purchasePrice, currency, lang)}
                          </PrivacyValue>
                        </td>
                        <td className="px-2.5 py-3.5 text-right font-medium text-ink-primary tabular-nums whitespace-nowrap xl:px-3">
                          <PrivacyValue>
                            {formatCurrency(view.remainingAmount, currency, lang)}
                          </PrivacyValue>
                        </td>
                        <td className="px-2.5 py-3.5 text-right font-medium text-debt-walnut tabular-nums whitespace-nowrap xl:px-3">
                          <PrivacyValue>
                            {formatCurrency(view.monthlyBurn, currency, lang)}
                          </PrivacyValue>
                        </td>
                        <td className="px-2.5 py-3.5 text-right text-ink-muted tabular-nums whitespace-nowrap xl:px-3">
                          <PrivacyValue>
                            {formatCurrency(view.dailyBurn, currency, lang)}
                          </PrivacyValue>
                        </td>
                        <td className="px-3.5 py-3.5 xl:px-4">
                          {view.status === 'active' && (
                            <div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                                <div
                                  className="h-full rounded-full bg-debt-walnut"
                                  style={{ width: `${clampedPct}%` }}
                                />
                              </div>
                              <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
                                <span className="whitespace-nowrap">
                                  {t.selfDebt.paidOffPercent(
                                    formatPercent(view.paidOffPercent, 1, lang),
                                  )}
                                </span>
                                <span className="font-medium whitespace-nowrap text-ink-primary">
                                  {formatRemainingMonthsLabel(view.remainingDays, lang)}
                                </span>
                              </div>
                            </div>
                          )}

                          {view.status === 'paid_off' && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex rounded-full bg-badge-up-bg px-2.5 py-0.5 text-[11px] font-semibold text-badge-up-ink">
                                {t.selfDebt.paidOff}
                              </span>
                              {view.bonusDays > 0 && (
                                <span className="text-[11px] text-ink-muted tabular-nums">
                                  {t.selfDebt.bonusDaysShort(view.bonusDays)}
                                </span>
                              )}
                            </div>
                          )}

                          {view.status === 'closed_early' && (
                            <div className="flex flex-col gap-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-medium text-ink-muted tabular-nums">
                                  {t.selfDebt.closedOn(
                                    formatShortDate(view.item.closedEarlyDate ?? null, lang),
                                  )}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleReopen(view.item.id, view.item.name)}
                                  className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-primary hover:bg-subtle"
                                >
                                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                  {t.selfDebt.reopenAsActive}
                                </button>
                              </div>
                              {view.realizedDailyCostRounded !== null && (
                                <span className="text-[11px] text-ink-muted tabular-nums">
                                  {t.selfDebt.realized}:{' '}
                                  <PrivacyValue className="font-medium whitespace-nowrap text-ink-primary">
                                    {formatCurrency(
                                      view.realizedDailyCostRounded,
                                      currency,
                                      lang,
                                    )}
                                    {t.common.perDay}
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
                  <tr className="h-12 border-t border-border-hairline bg-subtle/60 font-semibold text-ink-primary">
                    <td className="px-3.5 py-3 xl:px-4" colSpan={2}>
                      {t.selfDebt.totalCount(filteredViews.length)}
                    </td>
                    <td className="px-2.5 py-3 text-right tabular-nums whitespace-nowrap xl:px-3">
                      <PrivacyValue>
                        {formatCurrency(filteredTotals.price, currency, lang)}
                      </PrivacyValue>
                    </td>
                    <td className="px-2.5 py-3 text-right tabular-nums whitespace-nowrap xl:px-3">
                      <PrivacyValue>
                        {formatCurrency(filteredTotals.remaining, currency, lang)}
                      </PrivacyValue>
                    </td>
                    <td className="px-2.5 py-3 text-right text-debt-walnut tabular-nums whitespace-nowrap xl:px-3">
                      <PrivacyValue>
                        {formatCurrency(filteredTotals.monthlyBurn, currency, lang)}
                      </PrivacyValue>
                    </td>
                    <td className="px-2.5 py-3 text-right tabular-nums whitespace-nowrap xl:px-3">
                      <PrivacyValue>
                        {formatCurrency(filteredTotals.dailyBurn, currency, lang)}
                      </PrivacyValue>
                    </td>
                    <td className="px-3.5 py-3 text-[12px] font-medium text-ink-muted xl:px-4">
                      {effectiveFilter === 'active' ? t.common.thirtyDayEquivalent : '—'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="flex flex-col gap-3 md:hidden">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="self-debt-mobile-sort"
                  className="shrink-0 text-[12px] font-medium text-ink-muted"
                >
                  {t.common.sortBy}
                </label>
                <select
                  id="self-debt-mobile-sort"
                  value={sort?.key ?? ''}
                  onChange={(e) => {
                    const value = e.target.value as SelfDebtSortKey | '';
                    if (!value) {
                      setSort(null);
                    } else {
                      setSort((prev) => ({
                        key: value,
                        direction: prev?.key === value ? prev.direction : 'asc',
                      }));
                    }
                  }}
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-border-hairline bg-elevated px-3 py-2 text-[12px] font-medium text-ink-primary outline-none focus:border-ink-slate"
                >
                  <option value="">{t.common.sortDefault}</option>
                  <option value="item">{t.selfDebt.colItem}</option>
                  <option value="boughtDate">{t.selfDebt.colBoughtDate}</option>
                  <option value="price">{t.selfDebt.colPrice}</option>
                  <option value="remaining">{t.selfDebt.colRemaining}</option>
                  <option value="monthlyBurn">{t.selfDebt.colMonthlyBurn}</option>
                  <option value="dailyBurn">{t.selfDebt.colDailyBurn}</option>
                  <option value="progress">{t.selfDebt.colProgress}</option>
                </select>
                {sort && (
                  <button
                    type="button"
                    aria-label={
                      sort.direction === 'asc'
                        ? t.common.sortDescending
                        : t.common.sortAscending
                    }
                    onClick={() =>
                      setSort((prev) =>
                        prev
                          ? {
                              key: prev.key,
                              direction: prev.direction === 'asc' ? 'desc' : 'asc',
                            }
                          : null,
                      )
                    }
                    className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-hairline bg-surface text-ink-primary transition-colors hover:bg-subtle"
                  >
                    {sort.direction === 'asc' ? (
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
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
                          {t.selfDebt.boughtOn(formatShortDate(view.item.boughtDate, lang))}
                        </p>
                      </div>
                      {view.status === 'paid_off' && (
                        <span className="shrink-0 rounded-full bg-badge-up-bg px-2 py-0.5 text-[11px] font-semibold text-badge-up-ink">
                          {t.selfDebt.paidOff}
                        </span>
                      )}
                      {view.status === 'active' && (
                        <span className="shrink-0 text-[12px] font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                          {formatRemainingMonthsLabel(view.remainingDays, lang)}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5 text-[12px]">
                      <div>
                        <p className="text-ink-muted">{t.selfDebt.colPrice}</p>
                        <p className="font-medium whitespace-nowrap text-ink-primary tabular-nums">
                          <PrivacyValue>
                            {formatCurrency(view.item.purchasePrice, currency, lang)}
                          </PrivacyValue>
                        </p>
                      </div>
                      <div>
                        <p className="text-ink-muted">{t.selfDebt.colRemaining}</p>
                        <p className="font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                          <PrivacyValue>
                            {formatCurrency(view.remainingAmount, currency, lang)}
                          </PrivacyValue>
                        </p>
                      </div>
                      <div>
                        <p className="text-ink-muted">{t.selfDebt.monthlyBurn}</p>
                        <p className="font-semibold whitespace-nowrap text-debt-walnut tabular-nums">
                          <PrivacyValue>
                            {formatCurrency(view.monthlyBurn, currency, lang)}
                          </PrivacyValue>
                        </p>
                      </div>
                      <div>
                        <p className="text-ink-muted">{t.selfDebt.dailyBurn}</p>
                        <p className="font-medium whitespace-nowrap text-ink-primary tabular-nums">
                          <PrivacyValue>
                            {formatCurrency(view.dailyBurn, currency, lang)}
                          </PrivacyValue>
                        </p>
                      </div>
                    </div>

                    {view.status === 'active' && (
                      <div className="mt-3">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                          <div
                            className="h-full rounded-full bg-debt-walnut"
                            style={{ width: `${clampedPct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
                          {t.selfDebt.paidOffPercent(
                            formatPercent(view.paidOffPercent, 1, lang),
                          )}
                        </p>
                      </div>
                    )}

                    {view.status === 'paid_off' && view.bonusDays > 0 && (
                      <p className="mt-2.5 text-[11px] text-ink-muted tabular-nums">
                        {t.selfDebt.bonusDaysLong(view.bonusDays)}
                      </p>
                    )}

                    {view.status === 'closed_early' && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-2.5">
                        <span className="text-[11px] text-ink-muted tabular-nums">
                          {view.realizedDailyCostRounded !== null ? (
                            <>
                              {t.selfDebt.realized}{' '}
                              <PrivacyValue className="font-medium whitespace-nowrap text-ink-primary">
                                {formatCurrency(
                                  view.realizedDailyCostRounded,
                                  currency,
                                  lang,
                                )}
                                {t.common.perDay}
                              </PrivacyValue>
                            </>
                          ) : (
                            t.selfDebt.closedEarly
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleReopen(view.item.id, view.item.name)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-primary hover:bg-canvas"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          {t.selfDebt.reopenAsActive}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}

              <div className="rounded-2xl border border-border-hairline bg-canvas/70 p-4 text-[12px]">
                <p className="font-semibold text-ink-primary">
                  {t.selfDebt.totalCount(filteredViews.length)}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-ink-muted">{t.selfDebt.colPrice}</p>
                    <p className="font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                      <PrivacyValue>
                        {formatCurrency(filteredTotals.price, currency, lang)}
                      </PrivacyValue>
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">{t.selfDebt.colRemaining}</p>
                    <p className="font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                      <PrivacyValue>
                        {formatCurrency(filteredTotals.remaining, currency, lang)}
                      </PrivacyValue>
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">{t.selfDebt.monthlyBurn}</p>
                    <p className="font-semibold whitespace-nowrap text-debt-walnut tabular-nums">
                      <PrivacyValue>
                        {formatCurrency(filteredTotals.monthlyBurn, currency, lang)}
                      </PrivacyValue>
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">{t.selfDebt.dailyBurn}</p>
                    <p className="font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                      <PrivacyValue>
                        {formatCurrency(filteredTotals.dailyBurn, currency, lang)}
                      </PrivacyValue>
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
