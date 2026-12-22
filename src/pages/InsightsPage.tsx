import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { todayISODate } from '../engine/dates';
import {
  computeSelfDebtHistory,
  computeSelfDebtTotals,
  evaluateSelfDebtItems,
} from '../engine/selfDebt';
import {
  LIQUIDITY_TIERS,
  type MonthlyWealthPoint,
  type SelfDebtHistoryPoint,
} from '../engine/types';
import { computeMomPercent, computeMonthlyWealthSeries } from '../engine/wealth';
import { PrivacyValue } from '../components/PrivacyValue';
import { RangePills } from '../components/RangePills';
import {
  formatCompactIDR,
  formatIDR,
  formatSignedIDR,
  formatSignedPercent,
  formatYearMonthLong,
  formatYearMonthShort,
  TIER_META,
} from '../lib/format';
import { useFinansStore } from '../store/useFinansStore';

interface JourneyTooltipProps {
  active?: boolean;
  payload?: readonly { payload?: MonthlyWealthPoint }[];
}

const WealthJourneyTooltip: React.FC<JourneyTooltipProps> = ({ active, payload }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-surface p-3 text-[12px] text-ink-primary">
      <p className="font-semibold">{formatYearMonthLong(point.month)}</p>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-6 border-b border-border-hairline pb-1 font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-ink-slate" aria-hidden="true" />
            Total
          </span>
          <span>{formatIDR(point.total)}</span>
        </div>
        {LIQUIDITY_TIERS.map((tier) => (
          <div key={tier} className="flex items-center justify-between gap-6">
            <span className="inline-flex items-center gap-1.5 text-ink-muted">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: TIER_META[tier].line }}
                aria-hidden="true"
              />
              {TIER_META[tier].label}
            </span>
            <span className="font-medium">{formatIDR(point[tier])}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface GrowthTooltipProps {
  active?: boolean;
  payload?: readonly { payload?: { month: string; delta: number } }[];
}

const MonthlyGrowthTooltip: React.FC<GrowthTooltipProps> = ({ active, payload }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-surface p-3 text-[12px] text-ink-primary">
      <p className="font-semibold">{formatYearMonthLong(point.month)}</p>
      <p
        className={`mt-1 font-semibold tabular-nums ${
          point.delta >= 0 ? 'text-delta-up' : 'text-delta-down'
        }`}
      >
        {formatSignedIDR(point.delta)}
      </p>
    </div>
  );
};

interface BurnTooltipProps {
  active?: boolean;
  payload?: readonly { payload?: SelfDebtHistoryPoint }[];
}

const BurnTrendTooltip: React.FC<BurnTooltipProps> = ({ active, payload }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-surface p-3 text-[12px] text-ink-primary">
      <p className="font-semibold">{formatYearMonthLong(point.month)}</p>
      <p className="mt-1 font-semibold text-debt-walnut tabular-nums">
        {formatIDR(point.monthlyBurn)}/mo
      </p>
    </div>
  );
};

const ActiveCountTooltip: React.FC<BurnTooltipProps> = ({ active, payload }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-surface p-3 text-[12px] text-ink-primary">
      <p className="font-semibold">{formatYearMonthLong(point.month)}</p>
      <p className="mt-1 font-semibold tabular-nums">
        {point.activeItemCount} active {point.activeItemCount === 1 ? 'item' : 'items'}
      </p>
    </div>
  );
};

export const InsightsPage: React.FC = () => {
  const accounts = useFinansStore((s) => s.data.accounts);
  const snapshots = useFinansStore((s) => s.data.snapshots);
  const selfDebtItems = useFinansStore((s) => s.data.selfDebtItems);
  const insightsRange = useFinansStore((s) => s.insightsRange);
  const setInsightsRange = useFinansStore((s) => s.setInsightsRange);

  const today = todayISODate();

  const wealthSeries = useMemo(
    () => computeMonthlyWealthSeries(accounts, snapshots, today, insightsRange),
    [accounts, snapshots, today, insightsRange],
  );

  const monthsOverride = useMemo(
    () => (wealthSeries.length > 0 ? wealthSeries.map((p) => p.month) : undefined),
    [wealthSeries],
  );

  const debtHistory = useMemo(
    () => computeSelfDebtHistory(selfDebtItems, today, insightsRange, monthsOverride),
    [selfDebtItems, today, insightsRange, monthsOverride],
  );

  const debtTotals = useMemo(() => {
    const views = evaluateSelfDebtItems(selfDebtItems, today);
    return computeSelfDebtTotals(views);
  }, [selfDebtItems, today]);

  const growthBars = useMemo(
    () =>
      wealthSeries
        .filter((p): p is MonthlyWealthPoint & { momDelta: number } => p.momDelta !== null)
        .map((p) => ({
          month: p.month,
          delta: p.momDelta,
        })),
    [wealthSeries],
  );

  const periodStats = useMemo(() => {
    if (wealthSeries.length < 2) {
      return {
        periodGrowth: null as number | null,
        periodPercent: null as number | null,
        avgMonthlyGrowth: null as number | null,
      };
    }
    const first = wealthSeries[0]!;
    const last = wealthSeries[wealthSeries.length - 1]!;
    const periodGrowth = last.total - first.total;
    const periodPercent = computeMomPercent(last.total, first.total);
    const avgMonthlyGrowth = Math.round(periodGrowth / (wealthSeries.length - 1));
    return { periodGrowth, periodPercent, avgMonthlyGrowth };
  }, [wealthSeries]);

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Page-level Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-semibold text-ink-primary md:text-[20px]">
            Insights
          </h1>
          <p className="text-[12px] text-ink-muted">
            Historical wealth progression and self-debt payoff trends
          </p>
        </div>
        <RangePills
          value={insightsRange}
          onChange={setInsightsRange}
          ariaLabel="Insights time range"
        />
      </div>

      {/* 3 KPI Cards */}
      <section aria-label="Insights summary" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-medium text-ink-muted">Period growth</h2>
            {periodStats.periodPercent !== null ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  periodStats.periodPercent >= 0
                    ? 'bg-[#DCFCE7] text-[#065F46]'
                    : 'bg-[#FEE2E2] text-[#991B1B]'
                }`}
              >
                <PrivacyValue>{formatSignedPercent(periodStats.periodPercent)}</PrivacyValue>
              </span>
            ) : null}
          </div>
          <p
            className={`mt-2 text-[26px] leading-tight font-bold tracking-[-0.02em] md:text-[28px] ${
              periodStats.periodGrowth === null
                ? 'text-ink-primary'
                : periodStats.periodGrowth >= 0
                  ? 'text-delta-up'
                  : 'text-delta-down'
            }`}
          >
            <PrivacyValue>
              {periodStats.periodGrowth === null
                ? '—'
                : formatSignedIDR(periodStats.periodGrowth)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            {wealthSeries.length >= 2
              ? `${formatYearMonthShort(wealthSeries[0]!.month)} – ${formatYearMonthShort(wealthSeries[wealthSeries.length - 1]!.month)}`
              : 'Need at least 2 months'}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">Average monthly growth</h2>
          <p
            className={`mt-2 text-[26px] leading-tight font-bold tracking-[-0.02em] md:text-[28px] ${
              periodStats.avgMonthlyGrowth === null
                ? 'text-ink-primary'
                : periodStats.avgMonthlyGrowth >= 0
                  ? 'text-delta-up'
                  : 'text-delta-down'
            }`}
          >
            <PrivacyValue>
              {periodStats.avgMonthlyGrowth === null
                ? '—'
                : formatSignedIDR(periodStats.avgMonthlyGrowth)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            Across selected {insightsRange} window
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">Current monthly burn</h2>
          <p className="mt-2 text-[26px] leading-tight font-bold tracking-[-0.02em] text-debt-walnut md:text-[28px]">
            <PrivacyValue>{formatIDR(debtTotals.monthlyBurn)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted tabular-nums">
            30-day equivalent · {debtTotals.activeCount} active
          </p>
        </div>
      </section>

      {/* Wealth Row: 4-line Wealth journey + Standalone Monthly wealth growth */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
                Wealth journey
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                Total and liquidity tiers over time
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-medium text-ink-muted">
            <span className="inline-flex items-center gap-1.5 text-ink-primary">
              <span className="h-2 w-2 rounded-full bg-ink-slate" aria-hidden="true" />
              Total
            </span>
            {LIQUIDITY_TIERS.map((tier) => (
              <span key={tier} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: TIER_META[tier].line }}
                  aria-hidden="true"
                />
                {TIER_META[tier].label}
              </span>
            ))}
          </div>

          {snapshots.length === 0 || wealthSeries.length === 0 ? (
            <div className="mt-4 flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[280px]">
              <p className="text-[13px] font-medium text-ink-primary">No wealth history yet</p>
              <p className="mt-1 max-w-[280px] text-[12px] text-ink-muted">
                Record account snapshots to see total and tier trends over time.
              </p>
            </div>
          ) : (
            <div className="mt-4 h-[260px] w-full md:h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={wealthSeries}
                  margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
                >
                  <CartesianGrid horizontal vertical={false} stroke="#ECEEF2" />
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
                    content={<WealthJourneyTooltip />}
                    cursor={{ stroke: '#E6E8EC', strokeWidth: 1 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#1F2937"
                    strokeWidth={2}
                    dot={wealthSeries.length === 1 ? { r: 3.5, fill: '#1F2937', strokeWidth: 0 } : false}
                    activeDot={{ r: 4, fill: '#1F2937', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="full_liquid"
                    stroke={TIER_META.full_liquid.line}
                    strokeWidth={2}
                    dot={
                      wealthSeries.length === 1
                        ? { r: 3.5, fill: TIER_META.full_liquid.line, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{
                      r: 3.5,
                      fill: TIER_META.full_liquid.line,
                      stroke: '#FFFFFF',
                      strokeWidth: 2,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="semi_liquid"
                    stroke={TIER_META.semi_liquid.line}
                    strokeWidth={2}
                    dot={
                      wealthSeries.length === 1
                        ? { r: 3.5, fill: TIER_META.semi_liquid.line, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{
                      r: 3.5,
                      fill: TIER_META.semi_liquid.line,
                      stroke: '#FFFFFF',
                      strokeWidth: 2,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="non_liquid"
                    stroke={TIER_META.non_liquid.line}
                    strokeWidth={2}
                    dot={
                      wealthSeries.length === 1
                        ? { r: 3.5, fill: TIER_META.non_liquid.line, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{
                      r: 3.5,
                      fill: TIER_META.non_liquid.line,
                      stroke: '#FFFFFF',
                      strokeWidth: 2,
                    }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
              Monthly wealth growth
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              Month-over-month change in total wealth
            </p>
          </div>

          {growthBars.length === 0 ? (
            <div className="mt-7 flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[280px]">
              <p className="text-[13px] font-medium text-ink-primary">Not enough data yet</p>
              <p className="mt-1 max-w-[280px] text-[12px] text-ink-muted">
                Need at least 2 months of snapshots to compare monthly growth.
              </p>
            </div>
          ) : (
            <div className="mt-7 h-[260px] w-full md:h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={growthBars}
                  margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
                >
                  <CartesianGrid horizontal vertical={false} stroke="#ECEEF2" />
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
                  <ReferenceLine y={0} stroke="#E6E8EC" />
                  <Tooltip
                    content={<MonthlyGrowthTooltip />}
                    cursor={{ fill: '#F6F7F9' }}
                  />
                  <Bar dataKey="delta" radius={[6, 6, 0, 0]} maxBarSize={36}>
                    {growthBars.map((entry) => (
                      <Cell
                        key={entry.month}
                        fill={entry.delta >= 0 ? '#059669' : '#DC2626'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Self-Debt Trends Row: Two Separate Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
              Monthly burn trend
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              Active self-debt monthly burn (30-day equivalent)
            </p>
          </div>

          {selfDebtItems.length === 0 || debtHistory.length === 0 ? (
            <div className="mt-4 flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[260px]">
              <p className="text-[13px] font-medium text-ink-primary">No self-debt history yet</p>
              <p className="mt-1 max-w-[280px] text-[12px] text-ink-muted">
                Add a purchase in Self-Debt to track your monthly burn trend.
              </p>
            </div>
          ) : (
            <div className="mt-4 h-[240px] w-full md:h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={debtHistory}
                  margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
                >
                  <CartesianGrid horizontal vertical={false} stroke="#ECEEF2" />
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
                    content={<BurnTrendTooltip />}
                    cursor={{ stroke: '#E6E8EC', strokeWidth: 1 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="monthlyBurn"
                    stroke="#8B5A2B"
                    strokeWidth={2}
                    dot={debtHistory.length === 1 ? { r: 3.5, fill: '#8B5A2B', strokeWidth: 0 } : false}
                    activeDot={{ r: 4, fill: '#8B5A2B', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
              Active self-debt items
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              Count of active purchases per month
            </p>
          </div>

          {selfDebtItems.length === 0 || debtHistory.length === 0 ? (
            <div className="mt-4 flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[260px]">
              <p className="text-[13px] font-medium text-ink-primary">No active items tracked yet</p>
              <p className="mt-1 max-w-[280px] text-[12px] text-ink-muted">
                Active purchase counts appear here once you add self-debt items.
              </p>
            </div>
          ) : (
            <div className="mt-4 h-[240px] w-full md:h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={debtHistory}
                  margin={{ top: 20, right: 12, bottom: 4, left: 4 }}
                >
                  <CartesianGrid horizontal vertical={false} stroke="#ECEEF2" />
                  <XAxis
                    dataKey="month"
                    tickFormatter={formatYearMonthShort}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6B7280', fontSize: 12 }}
                    dy={8}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                    tick={{ fill: '#6B7280', fontSize: 12 }}
                  />
                  <Tooltip
                    content={<ActiveCountTooltip />}
                    cursor={{ fill: '#F6F7F9' }}
                  />
                  <Bar
                    dataKey="activeItemCount"
                    fill="#B08968"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  >
                    <LabelList
                      dataKey="activeItemCount"
                      position="top"
                      fill="#111111"
                      fontSize={12}
                      fontWeight={600}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
