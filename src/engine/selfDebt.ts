import { roundTo2 } from './currency';
import { diffDays, listYearMonths, monthEvalDate, toYearMonth } from './dates';
import type {
  InsightsRange,
  ISODate,
  SelfDebtHistoryPoint,
  SelfDebtItem,
  SelfDebtItemView,
  SelfDebtPreview,
  SelfDebtStatus,
  SelfDebtTotals,
  YearMonth,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function formatRemainingMonths(remainingDays: number): string {
  if (remainingDays <= 0) return '0 mo';
  if (remainingDays < 30) return '< 1 mo left';
  return `${(remainingDays / 30).toFixed(1)} mo left`;
}

function deriveSelfDebtStatus(
  item: SelfDebtItem,
  asOfDate: ISODate,
): SelfDebtStatus {
  if (item.closedEarlyDate) return 'closed_early';
  if (asOfDate >= item.refreshDate) return 'paid_off';
  return 'active';
}

export function evaluateSelfDebtItem(
  item: SelfDebtItem,
  asOfDate: ISODate,
): SelfDebtItemView {
  const totalDays = Math.max(1, diffDays(item.boughtDate, item.refreshDate));
  const rawDailyBurn = item.purchasePrice / totalDays;
  const rawMonthlyBurn = rawDailyBurn * 30;
  const dailyBurn = roundTo2(rawDailyBurn);
  const monthlyBurn = roundTo2(rawMonthlyBurn);
  const status = deriveSelfDebtStatus(item, asOfDate);

  if (status === 'closed_early') {
    const closedDate = item.closedEarlyDate!;
    const rawClosedElapsed = diffDays(item.boughtDate, closedDate);
    const closedDays = Math.max(1, rawClosedElapsed);
    const elapsedDays = clamp(rawClosedElapsed, 0, totalDays);
    const realizedDailyCost =
      (item.purchasePrice - (item.resalePrice ?? 0)) / closedDays;

    return {
      item,
      status,
      totalDays,
      elapsedDays,
      remainingDays: 0,
      rawDailyBurn,
      rawMonthlyBurn,
      dailyBurn,
      monthlyBurn,
      remainingAmount: 0,
      paidOffPercent: (elapsedDays / totalDays) * 100,
      remainingMonthsLabel: '0 mo',
      bonusDays: 0,
      realizedDailyCost,
      realizedDailyCostRounded: roundTo2(realizedDailyCost),
    };
  }

  if (status === 'paid_off') {
    const bonusDays = Math.max(0, diffDays(item.refreshDate, asOfDate));
    return {
      item,
      status,
      totalDays,
      elapsedDays: totalDays,
      remainingDays: 0,
      rawDailyBurn,
      rawMonthlyBurn,
      dailyBurn,
      monthlyBurn,
      remainingAmount: 0,
      paidOffPercent: 100,
      remainingMonthsLabel: '0 mo',
      bonusDays,
      realizedDailyCost: null,
      realizedDailyCostRounded: null,
    };
  }

  const elapsedDays = clamp(diffDays(item.boughtDate, asOfDate), 0, totalDays);
  const remainingDays = Math.max(0, totalDays - elapsedDays);
  const remainingAmount = roundTo2(
    item.purchasePrice * (remainingDays / totalDays),
  );
  const paidOffPercent = (elapsedDays / totalDays) * 100;

  return {
    item,
    status,
    totalDays,
    elapsedDays,
    remainingDays,
    rawDailyBurn,
    rawMonthlyBurn,
    dailyBurn,
    monthlyBurn,
    remainingAmount,
    paidOffPercent,
    remainingMonthsLabel: formatRemainingMonths(remainingDays),
    bonusDays: 0,
    realizedDailyCost: null,
    realizedDailyCostRounded: null,
  };
}

export function evaluateSelfDebtItems(
  items: readonly SelfDebtItem[],
  asOfDate: ISODate,
): SelfDebtItemView[] {
  return items.map((item) => evaluateSelfDebtItem(item, asOfDate));
}

export function closeSelfDebtEarly(
  item: SelfDebtItem,
  closedEarlyDate: ISODate,
  resalePrice?: number,
): SelfDebtItem {
  return {
    ...item,
    closedEarlyDate,
    ...(resalePrice !== undefined ? { resalePrice } : {}),
  };
}

export function reopenSelfDebtItem(item: SelfDebtItem): SelfDebtItem {
  const { closedEarlyDate: _closed, resalePrice: _resale, ...rest } = item;
  return rest as SelfDebtItem;
}

/**
 * Computes KPI totals across evaluated self-debt items.
 * Sums `rawDailyBurn` and `rawMonthlyBurn` unrounded across active items
 * before applying `Math.round()` once for display.
 */
export function computeSelfDebtTotals(
  views: readonly SelfDebtItemView[],
): SelfDebtTotals {
  let activeCount = 0;
  let paidOffCount = 0;
  let closedEarlyCount = 0;
  let remainingSelfDebt = 0;
  let activePurchaseValue = 0;
  let rawDailyBurnTotal = 0;
  let rawMonthlyBurnTotal = 0;

  for (const view of views) {
    if (view.status === 'active') {
      activeCount += 1;
      remainingSelfDebt += view.remainingAmount;
      activePurchaseValue += view.item.purchasePrice;
      rawDailyBurnTotal += view.rawDailyBurn;
      rawMonthlyBurnTotal += view.rawMonthlyBurn;
    } else if (view.status === 'paid_off') {
      paidOffCount += 1;
    } else {
      closedEarlyCount += 1;
    }
  }

  return {
    activeCount,
    paidOffCount,
    closedEarlyCount,
    remainingSelfDebt: roundTo2(remainingSelfDebt),
    activePurchaseValue: roundTo2(activePurchaseValue),
    rawDailyBurnTotal,
    rawMonthlyBurnTotal,
    dailyBurn: roundTo2(rawDailyBurnTotal),
    monthlyBurn: roundTo2(rawMonthlyBurnTotal),
  };
}

/**
 * Selects up to `limit` (default 3) active self-debt items ordered by highest
 * monthly burn, plus the count of hidden active items.
 */
export function selectSelfDebtPreview(
  views: readonly SelfDebtItemView[],
  limit = 3,
): SelfDebtPreview {
  const active = views
    .filter((v) => v.status === 'active')
    .sort((a, b) => {
      if (b.rawMonthlyBurn !== a.rawMonthlyBurn) {
        return b.rawMonthlyBurn - a.rawMonthlyBurn;
      }
      if (b.remainingAmount !== a.remainingAmount) {
        return b.remainingAmount - a.remainingAmount;
      }
      return a.item.name.localeCompare(b.item.name);
    });

  return {
    topItems: active.slice(0, limit),
    hiddenCount: Math.max(0, active.length - limit),
  };
}

/**
 * Deterministic check for whether an item was active on evaluation date `D`.
 */
function isSelfDebtActiveOnDate(
  item: SelfDebtItem,
  date: ISODate,
): boolean {
  return (
    item.boughtDate <= date &&
    date < item.refreshDate &&
    (!item.closedEarlyDate || date < item.closedEarlyDate)
  );
}

function sliceHistoryByRange<T>(series: readonly T[], range: InsightsRange): T[] {
  if (range === '6M') return series.slice(-6);
  if (range === '1Y') return series.slice(-12);
  return series.slice();
}

/**
 * Computes deterministic historical series for Insights:
 * - `Monthly burn trend`: Math.round(sum(rawMonthlyBurn of active items on D))
 * - `Active self-debt items`: integer count of active items on D
 */
export function computeSelfDebtHistory(
  items: readonly SelfDebtItem[],
  today: ISODate,
  range: InsightsRange = 'ALL',
  monthsOverride?: readonly YearMonth[],
): SelfDebtHistoryPoint[] {
  const todayYm = toYearMonth(today);
  let months: YearMonth[];

  if (monthsOverride) {
    months = monthsOverride.slice();
  } else {
    let earliestYm: YearMonth | null = null;
    for (const item of items) {
      if (item.boughtDate > today) continue;
      const ym = toYearMonth(item.boughtDate);
      if (earliestYm === null || ym < earliestYm) {
        earliestYm = ym;
      }
    }
    if (earliestYm === null) return [];
    months = listYearMonths(earliestYm, todayYm);
  }

  const fullSeries: SelfDebtHistoryPoint[] = months.map((month) => {
    const asOfDate = monthEvalDate(month, today);
    let rawMonthlySum = 0;
    let activeItemCount = 0;

    for (const item of items) {
      if (!isSelfDebtActiveOnDate(item, asOfDate)) continue;
      const totalDays = Math.max(1, diffDays(item.boughtDate, item.refreshDate));
      rawMonthlySum += (item.purchasePrice / totalDays) * 30;
      activeItemCount += 1;
    }

    return {
      month,
      asOfDate,
      monthlyBurn: roundTo2(rawMonthlySum),
      activeItemCount,
    };
  });

  return monthsOverride ? fullSeries : sliceHistoryByRange(fullSeries, range);
}
