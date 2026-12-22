import React, { useMemo } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { todayISODate } from '../engine/dates';
import {
  computeSelfDebtTotals,
  evaluateSelfDebtItems,
  selectSelfDebtPreview,
} from '../engine/selfDebt';
import { LIQUIDITY_TIERS, type MonthlyWealthPoint } from '../engine/types';
import { computeMonthlyWealthSeries, computeWealthSummary } from '../engine/wealth';
import { PrivacyValue } from '../components/PrivacyValue';
import { RangePills } from '../components/RangePills';
import {
  formatCompactIDR,
  formatIDR,
  formatPercent,
  formatShortDate,
  formatSignedIDR,
  formatSignedPercent,
  formatYearMonthLong,
  formatYearMonthShort,
  TIER_META,
} from '../lib/format';
import { useFinansStore } from '../store/useFinansStore';

interface OverviewTooltipPayloadItem {
  payload?: MonthlyWealthPoint;
}

interface OverviewTooltipProps {
  active?: boolean;
  payload?: readonly OverviewTooltipPayloadItem[];
}

const WealthTooltip: React.FC<OverviewTooltipProps> = ({ active, payload }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-surface p-3 text-[12px] text-ink-primary">
      <p className="font-semibold text-ink-primary">
        {formatYearMonthLong(point.month)}
        {point.isCurrentMonth ? (
          <span className="ml-1.5 font-normal text-ink-muted">(Live)</span>
        ) : null}
      </p>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-6 border-b border-border-hairline pb-1 font-semibold">
          <span>Total wealth</span>
          <span>{formatIDR(point.total)}</span>
        </div>
        {LIQUIDITY_TIERS.map((tier) => (
          <div key={tier} className="flex items-center justify-between gap-6">
            <span className="inline-flex items-center gap-1.5 text-ink-muted">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: TIER_META[tier].fill }}
                aria-hidden="true"
              />
              {TIER_META[tier].label}
            </span>
            <span className="font-medium text-ink-primary">{formatIDR(point[tier])}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface OverviewPageProps {
  onOpenBulkUpdate?: () => void;
  onOpenAddAccount?: () => void;
  onOpenAddPurchase?: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  onOpenBulkUpdate,
  onOpenAddAccount,
  onOpenAddPurchase,
}) => {
  const accounts = useFinansStore((s) => s.data.accounts);
  const snapshots = useFinansStore((s) => s.data.snapshots);
  const selfDebtItems = useFinansStore((s) => s.data.selfDebtItems);
  const insightsRange = useFinansStore((s) => s.insightsRange);
  const setInsightsRange = useFinansStore((s) => s.setInsightsRange);
  const setActiveTab = useFinansStore((s) => s.setActiveTab);

  const today = todayISODate();

  const summary = useMemo(
    () => computeWealthSummary(accounts, snapshots, today),
    [accounts, snapshots, today],
  );

  const wealthSeries = useMemo(
    () => computeMonthlyWealthSeries(accounts, snapshots, today, insightsRange),
    [accounts, snapshots, today, insightsRange],
  );

  const debtViews = useMemo(
    () => evaluateSelfDebtItems(selfDebtItems, today),
    [selfDebtItems, today],
  );

  const debtTotals = useMemo(() => computeSelfDebtTotals(debtViews), [debtViews]);
  const debtPreview = useMemo(() => selectSelfDebtPreview(debtViews, 3), [debtViews]);

  const momPositive = summary.momPercent !== null && summary.momPercent >= 0;
  const deltaPositive = summary.momDelta !== null && summary.momDelta >= 0;

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* 3 KPI Cards */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-medium text-ink-muted">Total wealth</h2>
            {summary.momPercent !== null ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  momPositive
                    ? 'bg-[#DCFCE7] text-[#065F46]'
                    : 'bg-[#FEE2E2] text-[#991B1B]'
                }`}
              >
                <PrivacyValue>{formatSignedPercent(summary.momPercent)}</PrivacyValue> MoM
              </span>
            ) : (
              <span className="text-[11px] font-medium text-ink-muted tabular-nums">—</span>
            )}
          </div>
          <p className="mt-2 text-[26px] leading-tight font-bold tracking-[-0.02em] text-ink-primary md:text-[30px]">
            <PrivacyValue>{formatIDR(summary.total)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted tabular-nums">
            As of {formatShortDate(summary.asOfDate)}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">Monthly growth</h2>
          <p
            className={`mt-2 text-[26px] leading-tight font-bold tracking-[-0.02em] md:text-[30px] ${
              summary.momDelta === null
                ? 'text-ink-primary'
                : deltaPositive
                  ? 'text-delta-up'
                  : 'text-delta-down'
            }`}
          >
            <PrivacyValue>
              {summary.momDelta === null ? '—' : formatSignedIDR(summary.momDelta)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            {summary.momDelta === null
              ? 'No prior closed month snapshot'
              : 'vs prior closed month-end'}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-medium text-ink-muted">Active self-debt</h2>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-muted tabular-nums">
              <span
                className="h-2 w-2 rounded-full bg-debt-walnut"
                aria-hidden="true"
              />
              {debtTotals.activeCount} {debtTotals.activeCount === 1 ? 'item' : 'items'}
            </span>
          </div>
          <p className="mt-2 text-[26px] leading-tight font-bold tracking-[-0.02em] text-ink-primary md:text-[30px]">
            <PrivacyValue>{formatIDR(debtTotals.remainingSelfDebt)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            counts down daily ·{' '}
            <PrivacyValue className="font-medium text-ink-primary">
              {formatCompactIDR(debtTotals.monthlyBurn)}/mo
            </PrivacyValue>
          </p>
        </div>
      </section>

      {/* Total Wealth Single-Line Chart */}
      <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
              Total wealth
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              Closed month-end carryover with live current month
            </p>
          </div>
          <RangePills
            value={insightsRange}
            onChange={setInsightsRange}
            ariaLabel="Total wealth chart range"
          />
        </div>

        {snapshots.length === 0 || wealthSeries.length === 0 ? (
          <div className="mt-5 flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[280px]">
            <p className="text-[14px] font-medium text-ink-primary">No wealth snapshots yet</p>
            <p className="mt-1 max-w-[360px] text-[12px] text-ink-muted">
              Add an account and record your first balance to see total wealth over time.
            </p>
            {accounts.length === 0 && onOpenAddAccount ? (
              <button
                type="button"
                onClick={onOpenAddAccount}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add your first account
              </button>
            ) : accounts.length > 0 && onOpenBulkUpdate ? (
              <button
                type="button"
                onClick={onOpenBulkUpdate}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Update balances
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mt-5 h-[240px] w-full md:h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={wealthSeries}
                margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
              >
                <CartesianGrid
                  horizontal
                  vertical={false}
                  stroke="#ECEEF2"
                  strokeDasharray="0"
                />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatYearMonthShort}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                  dy={8}
                />
                <YAxis
                  tickFormatter={(v: number) => formatCompactIDR(v)}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                />
                <Tooltip
                  content={<WealthTooltip />}
                  cursor={{ stroke: '#E6E8EC', strokeWidth: 1 }}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Total wealth"
                  stroke="#1F2937"
                  strokeWidth={2}
                  dot={
                    wealthSeries.length === 1
                      ? { r: 4, fill: '#1F2937', stroke: '#FFFFFF', strokeWidth: 2 }
                      : false
                  }
                  activeDot={{
                    r: 4,
                    fill: '#1F2937',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Bottom 2-Column Preview Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Accounts by liquidity */}
        <section className="flex flex-col rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2 pb-4">
            <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
              Accounts by liquidity
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('wealth')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[12px] font-medium text-ink-muted hover:bg-canvas hover:text-ink-primary"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {accounts.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline p-6 text-center">
              <p className="text-[13px] text-ink-muted">No accounts added yet.</p>
              {onOpenAddAccount && (
                <button
                  type="button"
                  onClick={onOpenAddAccount}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add your first account
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border-hairline">
              {LIQUIDITY_TIERS.map((tier) => {
                const tierSummary = summary.byTier[tier];
                const meta = TIER_META[tier];
                return (
                  <div key={tier} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink-primary">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: meta.fill }}
                          aria-hidden="true"
                        />
                        {meta.label}
                      </span>
                      <span className="text-[13px] font-semibold text-ink-primary">
                        <PrivacyValue>{formatIDR(tierSummary.total)}</PrivacyValue>
                      </span>
                    </div>

                    {tierSummary.topAccounts.length === 0 ? (
                      <p className="mt-2 pl-4.5 text-[12px] text-ink-muted">No accounts yet</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5 pl-4.5">
                        {tierSummary.topAccounts.map((view) => (
                          <li
                            key={view.account.id}
                            className="flex items-center justify-between gap-3 text-[13px]"
                          >
                            <span className="min-w-0 truncate text-ink-muted">
                              {view.account.name}
                            </span>
                            <span className="shrink-0 font-medium text-ink-primary">
                              <PrivacyValue>{formatIDR(view.balance)}</PrivacyValue>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {tierSummary.hiddenCount > 0 && (
                      <p className="mt-1.5 pl-4.5 text-[12px] font-medium text-ink-muted tabular-nums">
                        +{tierSummary.hiddenCount} more{' '}
                        {tierSummary.hiddenCount === 1 ? 'account' : 'accounts'}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Self-debt preview */}
        <section className="flex flex-col rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2 pb-4">
            <div>
              <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
                Self-debt
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                Top items by monthly burn (30-day equivalent)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('self_debt')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[12px] font-medium text-ink-muted hover:bg-canvas hover:text-ink-primary"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {debtPreview.topItems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline p-6 text-center">
              <p className="text-[13px] text-ink-muted">No active self-debt items yet.</p>
              {onOpenAddPurchase && (
                <button
                  type="button"
                  onClick={onOpenAddPurchase}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add your first purchase
                </button>
              )}
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-border-hairline">
              {debtPreview.topItems.map((view) => {
                const clampedPct = Math.max(0, Math.min(100, view.paidOffPercent));
                return (
                  <li key={view.item.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-[14px] font-medium text-ink-primary">
                        {view.item.name}
                      </span>
                      <span className="shrink-0 text-[13px] font-semibold text-ink-primary">
                        <PrivacyValue>{formatIDR(view.monthlyBurn)}</PrivacyValue>
                        <span className="font-normal text-ink-muted">/mo</span>
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-full rounded-full bg-debt-walnut"
                        style={{ width: `${clampedPct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-ink-muted tabular-nums">
                      <span>{formatPercent(view.paidOffPercent)} paid off</span>
                      <span className="font-medium text-ink-primary">
                        {view.remainingMonthsLabel}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {debtPreview.hiddenCount > 0 && (
            <p className="mt-3 pt-3 border-t border-border-hairline text-[12px] font-medium text-ink-muted tabular-nums">
              +{debtPreview.hiddenCount} more{' '}
              {debtPreview.hiddenCount === 1 ? 'item' : 'items'}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
