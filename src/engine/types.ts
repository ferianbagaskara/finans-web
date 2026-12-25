import type { CurrencyCode } from './currency';

export type { CurrencyCode };

export type ISODate = string; // YYYY-MM-DD
export type YearMonth = string; // YYYY-MM

export type LiquidityTier = 'full_liquid' | 'semi_liquid' | 'non_liquid';
export type SelfDebtStatus = 'active' | 'paid_off' | 'closed_early';
export type InsightsRange = '6M' | '1Y' | 'ALL';

export const LIQUIDITY_TIERS: readonly LiquidityTier[] = [
  'full_liquid',
  'semi_liquid',
  'non_liquid',
] as const;

export interface FinerraMeta {
  revision: number;
  updatedAt: string;
  currency?: CurrencyCode;
  [key: string]: unknown;
}

export interface Account {
  id: string;
  name: string;
  tier: LiquidityTier;
  category?: string;
  maturityDate?: ISODate;
  createdAt?: ISODate;
  [key: string]: unknown;
}

export interface Snapshot {
  id: string;
  accountId: string;
  date: ISODate;
  balance: number;
  note?: string;
  notes?: Record<string, string>;
  [key: string]: unknown;
}

export interface SelfDebtItem {
  id: string;
  name: string;
  category?: string;
  purchasePrice: number;
  boughtDate: ISODate;
  refreshDate: ISODate;
  closedEarlyDate?: ISODate;
  resalePrice?: number;
  note?: string;
  [key: string]: unknown;
}

export interface FinerraData {
  schemaVersion: 1;
  meta: FinerraMeta;
  accounts: Account[];
  snapshots: Snapshot[];
  selfDebtItems: SelfDebtItem[];
  [key: string]: unknown;
}

// --- Derived Wealth View Models ---

export interface AccountBalanceView {
  account: Account;
  balance: number;
  updatedAt: ISODate | null;
  note: string | null;
  isMaturingSoon: boolean;
  daysToMaturity: number | null;
}

export interface TierSummary {
  tier: LiquidityTier;
  total: number;
  sharePercent: number;
  accounts: AccountBalanceView[];
  topAccounts: AccountBalanceView[];
  hiddenCount: number;
}

export interface MonthlyWealthPoint {
  month: YearMonth;
  asOfDate: ISODate;
  isCurrentMonth: boolean;
  total: number;
  full_liquid: number;
  semi_liquid: number;
  non_liquid: number;
  momDelta: number | null;
  momPercent: number | null;
}

export interface WealthSummary {
  asOfDate: ISODate;
  total: number;
  byTier: Record<LiquidityTier, TierSummary>;
  momDelta: number | null;
  momPercent: number | null;
}

// --- Derived Self-Debt View Models ---

export interface SelfDebtItemView {
  item: SelfDebtItem;
  status: SelfDebtStatus;
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  rawDailyBurn: number;
  rawMonthlyBurn: number;
  dailyBurn: number;
  monthlyBurn: number;
  remainingAmount: number;
  paidOffPercent: number;
  remainingMonthsLabel: string;
  bonusDays: number;
  realizedDailyCost: number | null;
  realizedDailyCostRounded: number | null;
}

export interface SelfDebtTotals {
  activeCount: number;
  paidOffCount: number;
  closedEarlyCount: number;
  remainingSelfDebt: number;
  activePurchaseValue: number;
  rawDailyBurnTotal: number;
  rawMonthlyBurnTotal: number;
  dailyBurn: number;
  monthlyBurn: number;
}

export interface SelfDebtPreview {
  topItems: SelfDebtItemView[];
  hiddenCount: number;
}

export interface SelfDebtHistoryPoint {
  month: YearMonth;
  asOfDate: ISODate;
  monthlyBurn: number;
  activeItemCount: number;
}
