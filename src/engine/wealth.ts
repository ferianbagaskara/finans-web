import {
  addMonthsToYearMonth,
  diffDays,
  endOfMonth,
  listYearMonths,
  monthEvalDate,
  toYearMonth,
} from './dates';
import { normalizeSnapshotNote } from './schema';
import {
  LIQUIDITY_TIERS,
  type Account,
  type AccountBalanceView,
  type InsightsRange,
  type ISODate,
  type LiquidityTier,
  type MonthlyWealthPoint,
  type Snapshot,
  type TierSummary,
  type WealthSummary,
  type YearMonth,
} from './types';

export interface SnapshotUpsertInput {
  accountId: string;
  date: ISODate;
  balance: number;
  id?: string;
  note?: string | null;
}

/**
 * Resolves a snapshot's note text from `snapshot.note` or `snapshot.notes[accountId]`.
 * Returns trimmed text if non-empty, otherwise `null`.
 */
export function getSnapshotNote(snapshot: Snapshot): string | null {
  const direct = snapshot.note?.trim();
  if (direct) return direct;
  const mapped = snapshot.notes?.[snapshot.accountId]?.trim();
  if (mapped) return mapped;
  return null;
}

/**
 * Upserts a snapshot for (accountId, date). Updating an account twice on the
 * same YYYY-MM-DD replaces that day's snapshot instead of duplicating it.
 */
export function upsertSnapshot(
  snapshots: readonly Snapshot[],
  input: SnapshotUpsertInput,
): Snapshot[] {
  const existingIdx = snapshots.findIndex(
    (s) => s.accountId === input.accountId && s.date === input.date,
  );

  if (existingIdx >= 0) {
    const existing = snapshots[existingIdx]!;
    const updated: Snapshot = {
      ...existing,
      balance: input.balance,
    };
    if (input.note !== undefined) {
      const normalized = normalizeSnapshotNote(input.note);
      if (normalized !== undefined) {
        updated.note = normalized;
      } else {
        delete updated.note;
      }
      delete updated.notes;
    }
    const next = snapshots.slice();
    next[existingIdx] = updated;
    return next;
  }

  const normalizedNote = normalizeSnapshotNote(input.note);
  const created: Snapshot = {
    id: input.id ?? `snap-${input.accountId}-${input.date}`,
    accountId: input.accountId,
    date: input.date,
    balance: input.balance,
    ...(normalizedNote !== undefined ? { note: normalizedNote } : {}),
  };
  return [...snapshots, created];
}

export function upsertSnapshotsBulk(
  snapshots: readonly Snapshot[],
  inputs: readonly SnapshotUpsertInput[],
): Snapshot[] {
  let current: Snapshot[] = snapshots.slice();
  for (const input of inputs) {
    current = upsertSnapshot(current, input);
  }
  return current;
}

/**
 * Returns the latest snapshot for `accountId` with `date <= asOfDate`,
 * or `null` if no snapshot exists on or before `asOfDate`.
 */
function getLatestSnapshotAsOf(
  snapshots: readonly Snapshot[],
  accountId: string,
  asOfDate: ISODate,
): Snapshot | null {
  let latest: Snapshot | null = null;
  for (const snap of snapshots) {
    if (snap.accountId !== accountId || snap.date > asOfDate) continue;
    if (latest === null || snap.date >= latest.date) {
      latest = snap;
    }
  }
  return latest;
}

/**
 * 30-day maturity highlight: true for `non_liquid` accounts with `maturityDate`
 * where `diffDays(asOfDate, maturityDate) <= 30` (includes already matured `<= 0`).
 */
export function evaluateMaturity(
  account: Account,
  asOfDate: ISODate,
): { isMaturingSoon: boolean; daysToMaturity: number | null } {
  if (!account.maturityDate) {
    return { isMaturingSoon: false, daysToMaturity: null };
  }
  const daysToMaturity = diffDays(asOfDate, account.maturityDate);
  const isMaturingSoon = account.tier === 'non_liquid' && daysToMaturity <= 30;
  return { isMaturingSoon, daysToMaturity };
}

function computeAccountBalances(
  accounts: readonly Account[],
  snapshots: readonly Snapshot[],
  asOfDate: ISODate,
): AccountBalanceView[] {
  return accounts.map((account) => {
    const latest = getLatestSnapshotAsOf(snapshots, account.id, asOfDate);
    const { isMaturingSoon, daysToMaturity } = evaluateMaturity(account, asOfDate);
    return {
      account,
      balance: latest ? latest.balance : 0,
      updatedAt: latest ? latest.date : null,
      note: latest ? getSnapshotNote(latest) : null,
      isMaturingSoon,
      daysToMaturity,
    };
  });
}

/**
 * Month-over-Month percentage change. Returns `null` when prior total is
 * missing or `0`.
 */
export function computeMomPercent(
  current: number,
  prior: number | null | undefined,
): number | null {
  if (prior === null || prior === undefined || prior === 0) {
    return null;
  }
  return ((current - prior) / prior) * 100;
}

export function computeTierSummaries(
  accounts: readonly Account[],
  snapshots: readonly Snapshot[],
  asOfDate: ISODate,
  topLimit = 3,
): { total: number; byTier: Record<LiquidityTier, TierSummary> } {
  const balances = computeAccountBalances(accounts, snapshots, asOfDate);
  const grouped: Record<LiquidityTier, AccountBalanceView[]> = {
    full_liquid: [],
    semi_liquid: [],
    non_liquid: [],
  };

  for (const view of balances) {
    grouped[view.account.tier].push(view);
  }

  let total = 0;
  const tierTotals: Record<LiquidityTier, number> = {
    full_liquid: 0,
    semi_liquid: 0,
    non_liquid: 0,
  };

  for (const tier of LIQUIDITY_TIERS) {
    grouped[tier].sort((a, b) => {
      if (b.balance !== a.balance) return b.balance - a.balance;
      return a.account.name.localeCompare(b.account.name);
    });
    const tierSum = grouped[tier].reduce((acc, item) => acc + item.balance, 0);
    tierTotals[tier] = tierSum;
    total += tierSum;
  }

  const byTier = {} as Record<LiquidityTier, TierSummary>;
  for (const tier of LIQUIDITY_TIERS) {
    const list = grouped[tier];
    const tierTotal = tierTotals[tier];
    byTier[tier] = {
      tier,
      total: tierTotal,
      sharePercent: total > 0 ? (tierTotal / total) * 100 : 0,
      accounts: list,
      topAccounts: list.slice(0, topLimit),
      hiddenCount: Math.max(0, list.length - topLimit),
    };
  }

  return { total, byTier };
}

function sliceByRange<T>(series: readonly T[], range: InsightsRange): T[] {
  if (range === '6M') return series.slice(-6);
  if (range === '1Y') return series.slice(-12);
  return series.slice();
}

/**
 * Builds monthly wealth progression across closed calendar month-ends (with
 * untouched accounts carrying forward) and Live Wealth for the current month.
 */
export function computeMonthlyWealthSeries(
  accounts: readonly Account[],
  snapshots: readonly Snapshot[],
  today: ISODate,
  range: InsightsRange = 'ALL',
): MonthlyWealthPoint[] {
  const todayYm = toYearMonth(today);
  const accountIds = new Set(accounts.map((a) => a.id));

  let earliestYm: YearMonth | null = null;
  for (const snap of snapshots) {
    if (!accountIds.has(snap.accountId) || snap.date > today) continue;
    const ym = toYearMonth(snap.date);
    if (earliestYm === null || ym < earliestYm) {
      earliestYm = ym;
    }
  }

  if (earliestYm === null) {
    if (accounts.length === 0) return [];
    earliestYm = todayYm;
  }

  const months = listYearMonths(earliestYm, todayYm);
  const fullSeries: MonthlyWealthPoint[] = [];

  for (let i = 0; i < months.length; i++) {
    const month = months[i]!;
    const isCurrentMonth = month === todayYm;
    const asOfDate = monthEvalDate(month, today);
    const { total, byTier } = computeTierSummaries(accounts, snapshots, asOfDate);

    const priorPoint = i > 0 ? fullSeries[i - 1]! : null;
    const momDelta = priorPoint !== null ? total - priorPoint.total : null;
    const momPercent = computeMomPercent(total, priorPoint?.total ?? null);

    fullSeries.push({
      month,
      asOfDate,
      isCurrentMonth,
      total,
      full_liquid: byTier.full_liquid.total,
      semi_liquid: byTier.semi_liquid.total,
      non_liquid: byTier.non_liquid.total,
      momDelta,
      momPercent,
    });
  }

  return sliceByRange(fullSeries, range);
}

/**
 * Computes Live Wealth summary as of `today` with MoM comparison against the
 * immediately preceding closed calendar month-end.
 */
export function computeWealthSummary(
  accounts: readonly Account[],
  snapshots: readonly Snapshot[],
  today: ISODate,
): WealthSummary {
  const { total, byTier } = computeTierSummaries(accounts, snapshots, today);
  const priorYm = addMonthsToYearMonth(toYearMonth(today), -1);
  const priorMonthEnd = endOfMonth(priorYm);
  const accountIds = new Set(accounts.map((a) => a.id));

  const hasPriorSnapshot = snapshots.some(
    (s) => accountIds.has(s.accountId) && s.date <= priorMonthEnd,
  );

  if (!hasPriorSnapshot) {
    return {
      asOfDate: today,
      total,
      byTier,
      momDelta: null,
      momPercent: null,
    };
  }

  const priorTotal = computeTierSummaries(accounts, snapshots, priorMonthEnd).total;
  return {
    asOfDate: today,
    total,
    byTier,
    momDelta: total - priorTotal,
    momPercent: computeMomPercent(total, priorTotal),
  };
}
