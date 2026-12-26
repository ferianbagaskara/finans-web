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
import { DEFAULT_CURRENCY, roundTo2, type CurrencyCode } from '../engine/currency';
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
import { PrivacyChartPlaceholder } from '../components/PrivacyChartPlaceholder';
import { PrivacyValue } from '../components/PrivacyValue';
import { RangePills } from '../components/RangePills';
import type { Language, TranslationDict } from '../i18n';
import {
  formatCompactCurrency,
  formatCurrency,
  formatSignedCurrency,
  formatSignedPercent,
  formatYearMonthLong,
  formatYearMonthShort,
  getTierMeta,
} from '../lib/format';
import { getChartPalette, type ChartPalette } from '../lib/theme';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';
import { useThemeStore } from '../store/useThemeStore';

interface JourneyTooltipProps {
  active?: boolean;
  payload?: readonly { payload?: MonthlyWealthPoint }[];
  chart: ChartPalette;
  currency: CurrencyCode;
  lang: Language;
  t: TranslationDict;
}

const WealthJourneyTooltip: React.FC<JourneyTooltipProps> = ({
  active,
  payload,
  chart,
  currency,
  lang,
  t,
}) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-elevated p-3 text-[12px] text-ink-primary">
      <p className="font-semibold">{formatYearMonthLong(point.month, lang)}</p>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-6 border-b border-border-hairline pb-1 font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: chart.totalLine }}
              aria-hidden="true"
            />
            {t.insights.total}
          </span>
          <span className="whitespace-nowrap">{formatCurrency(point.total, currency, lang)}</span>
        </div>
        {LIQUIDITY_TIERS.map((tier) => (
          <div key={tier} className="flex items-center justify-between gap-6">
            <span className="inline-flex items-center gap-1.5 text-ink-muted">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: chart.tierLines[tier] }}
                aria-hidden="true"
              />
              {getTierMeta(tier, lang).label}
            </span>
            <span className="font-medium whitespace-nowrap">
              {formatCurrency(point[tier], currency, lang)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface GrowthTooltipProps {
  active?: boolean;
  payload?: readonly { payload?: { month: string; delta: number } }[];
  currency: CurrencyCode;
  lang: Language;
}

const MonthlyGrowthTooltip: React.FC<GrowthTooltipProps> = ({
  active,
  payload,
  currency,
  lang,
}) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-elevated p-3 text-[12px] text-ink-primary">
      <p className="font-semibold">{formatYearMonthLong(point.month, lang)}</p>
      <p
        className={`mt-1 font-semibold whitespace-nowrap tabular-nums ${
          point.delta >= 0 ? 'text-delta-up' : 'text-delta-down'
        }`}
      >
        {formatSignedCurrency(point.delta, currency, lang)}
      </p>
    </div>
  );
};

interface BurnTooltipProps {
  active?: boolean;
  payload?: readonly { payload?: SelfDebtHistoryPoint }[];
  currency?: CurrencyCode;
  lang: Language;
  t: TranslationDict;
}

const BurnTrendTooltip: React.FC<BurnTooltipProps> = ({
  active,
  payload,
  currency = DEFAULT_CURRENCY,
  lang,
  t,
}) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-elevated p-3 text-[12px] text-ink-primary">
      <p className="font-semibold">{formatYearMonthLong(point.month, lang)}</p>
      <p className="mt-1 font-semibold whitespace-nowrap text-debt-walnut tabular-nums">
        {formatCurrency(point.monthlyBurn, currency, lang)}
        {t.common.perMonth}
      </p>
    </div>
  );
};

const ActiveCountTooltip: React.FC<BurnTooltipProps> = ({ active, payload, lang, t }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-elevated p-3 text-[12px] text-ink-primary">
      <p className="font-semibold">{formatYearMonthLong(point.month, lang)}</p>
      <p className="mt-1 font-semibold tabular-nums">
        {t.insights.activeItemsTooltip(point.activeItemCount)}
      </p>
    </div>
  );
};

export const InsightsPage: React.FC = () => {
  const { lang, t } = useI18n();
  const accounts = useFinerraStore((s) => s.data.accounts);
  const snapshots = useFinerraStore((s) => s.data.snapshots);
  const selfDebtItems = useFinerraStore((s) => s.data.selfDebtItems);
  const currency = useFinerraStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);
  const insightsRange = useFinerraStore((s) => s.insightsRange);
  const setInsightsRange = useFinerraStore((s) => s.setInsightsRange);
  const privacyBlur = useFinerraStore((s) => s.privacyBlur);
  const theme = useThemeStore((s) => s.theme);
  const chart = useMemo(() => getChartPalette(theme), [theme]);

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
    const avgMonthlyGrowth = roundTo2(periodGrowth / (wealthSeries.length - 1));
    return { periodGrowth, periodPercent, avgMonthlyGrowth };
  }, [wealthSeries]);

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Page-level Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] leading-tight font-bold tracking-[-0.02em] text-ink-primary">
            {t.insights.title}
          </h1>
          <p className="mt-0.5 text-[12px] text-ink-muted">{t.insights.subtitle}</p>
        </div>
        <RangePills
          value={insightsRange}
          onChange={setInsightsRange}
          ariaLabel={t.insights.rangeAria}
        />
      </div>

      {/* 3 KPI Cards */}
      <section aria-label={t.insights.summaryAria} className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-medium text-ink-muted">{t.insights.periodGrowth}</h2>
            {periodStats.periodPercent !== null ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  periodStats.periodPercent >= 0
                    ? 'bg-badge-up-bg text-badge-up-ink'
                    : 'bg-badge-down-bg text-badge-down-ink'
                }`}
              >
                <PrivacyValue>
                  {formatSignedPercent(periodStats.periodPercent, 1, lang)}
                </PrivacyValue>
              </span>
            ) : null}
          </div>
          <p
            className={`mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap tabular-nums sm:text-[26px] md:text-[20px] lg:text-[26px] xl:text-[30px] ${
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
                : formatSignedCurrency(periodStats.periodGrowth, currency, lang)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            {wealthSeries.length >= 2
              ? `${formatYearMonthShort(wealthSeries[0]!.month, lang)} – ${formatYearMonthShort(wealthSeries[wealthSeries.length - 1]!.month, lang)}`
              : t.insights.needTwoMonths}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">
            {t.insights.avgMonthlyGrowth}
          </h2>
          <p
            className={`mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap tabular-nums sm:text-[26px] md:text-[20px] lg:text-[26px] xl:text-[30px] ${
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
                : formatSignedCurrency(periodStats.avgMonthlyGrowth, currency, lang)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            {t.insights.acrossWindow(insightsRange)}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">
            {t.insights.currentMonthlyBurn}
          </h2>
          <p className="mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap text-debt-walnut tabular-nums sm:text-[26px] md:text-[20px] lg:text-[26px] xl:text-[30px]">
            <PrivacyValue>{formatCurrency(debtTotals.monthlyBurn, currency, lang)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted tabular-nums">
            {t.insights.thirtyDayActiveCount(debtTotals.activeCount)}
          </p>
        </div>
      </section>

      {/* Wealth Row: 4-line Wealth journey + Standalone Monthly wealth growth */}
      <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
                {t.insights.wealthJourney}
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                {t.insights.wealthJourneySubtitle}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-medium text-ink-muted">
            <span className="inline-flex items-center gap-1.5 text-ink-primary">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: chart.totalLine }}
                aria-hidden="true"
              />
              {t.insights.total}
            </span>
            {LIQUIDITY_TIERS.map((tier) => (
              <span key={tier} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: chart.tierLines[tier] }}
                  aria-hidden="true"
                />
                {getTierMeta(tier, lang).label}
              </span>
            ))}
          </div>

          {privacyBlur ? (
            <PrivacyChartPlaceholder className="mt-4 h-[260px] md:h-[280px]" />
          ) : snapshots.length === 0 || wealthSeries.length === 0 ? (
            <div className="mt-4 flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[280px]">
              <p className="text-[13px] font-medium text-ink-primary">
                {t.insights.noWealthHistoryTitle}
              </p>
              <p className="mt-1 max-w-[280px] text-[12px] text-ink-muted">
                {t.insights.noWealthHistoryDesc}
              </p>
            </div>
          ) : (
            <div className="mt-4 h-[260px] w-full md:h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={wealthSeries}
                  margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
                >
                  <CartesianGrid horizontal vertical={false} stroke={chart.gridStroke} />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v: string) => formatYearMonthShort(v, lang)}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chart.tickFill, fontSize: 12 }}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCurrency(v, currency, lang)}
                    axisLine={false}
                    tickLine={false}
                    width={76}
                    tick={{ fill: chart.tickFill, fontSize: 12 }}
                  />
                  <Tooltip
                    content={
                      <WealthJourneyTooltip
                        chart={chart}
                        currency={currency}
                        lang={lang}
                        t={t}
                      />
                    }
                    cursor={{ stroke: chart.cursorStroke, strokeWidth: 1 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke={chart.totalLine}
                    strokeWidth={2}
                    dot={
                      wealthSeries.length === 1
                        ? { r: 3.5, fill: chart.totalLine, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{
                      r: 4,
                      fill: chart.totalLine,
                      stroke: chart.dotRingStroke,
                      strokeWidth: 2,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="full_liquid"
                    stroke={chart.tierLines.full_liquid}
                    strokeWidth={2}
                    dot={
                      wealthSeries.length === 1
                        ? { r: 3.5, fill: chart.tierLines.full_liquid, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{
                      r: 3.5,
                      fill: chart.tierLines.full_liquid,
                      stroke: chart.dotRingStroke,
                      strokeWidth: 2,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="semi_liquid"
                    stroke={chart.tierLines.semi_liquid}
                    strokeWidth={2}
                    dot={
                      wealthSeries.length === 1
                        ? { r: 3.5, fill: chart.tierLines.semi_liquid, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{
                      r: 3.5,
                      fill: chart.tierLines.semi_liquid,
                      stroke: chart.dotRingStroke,
                      strokeWidth: 2,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="non_liquid"
                    stroke={chart.tierLines.non_liquid}
                    strokeWidth={2}
                    dot={
                      wealthSeries.length === 1
                        ? { r: 3.5, fill: chart.tierLines.non_liquid, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{
                      r: 3.5,
                      fill: chart.tierLines.non_liquid,
                      stroke: chart.dotRingStroke,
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
              {t.insights.monthlyWealthGrowth}
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              {t.insights.monthlyWealthGrowthSubtitle}
            </p>
          </div>

          {privacyBlur ? (
            <PrivacyChartPlaceholder className="mt-7 h-[260px] md:h-[280px]" />
          ) : growthBars.length === 0 ? (
            <div className="mt-7 flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[280px]">
              <p className="text-[13px] font-medium text-ink-primary">
                {t.insights.notEnoughDataTitle}
              </p>
              <p className="mt-1 max-w-[280px] text-[12px] text-ink-muted">
                {t.insights.notEnoughDataDesc}
              </p>
            </div>
          ) : (
            <div className="mt-7 h-[260px] w-full md:h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={growthBars}
                  margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
                >
                  <CartesianGrid horizontal vertical={false} stroke={chart.gridStroke} />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v: string) => formatYearMonthShort(v, lang)}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chart.tickFill, fontSize: 12 }}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCurrency(v, currency, lang)}
                    axisLine={false}
                    tickLine={false}
                    width={76}
                    tick={{ fill: chart.tickFill, fontSize: 12 }}
                  />
                  <ReferenceLine y={0} stroke={chart.referenceStroke} />
                  <Tooltip
                    content={<MonthlyGrowthTooltip currency={currency} lang={lang} />}
                    cursor={{ fill: chart.cursorBarFill }}
                  />
                  <Bar dataKey="delta" radius={[6, 6, 0, 0]} maxBarSize={36}>
                    {growthBars.map((entry) => (
                      <Cell
                        key={entry.month}
                        fill={entry.delta >= 0 ? chart.deltaUp : chart.deltaDown}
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
      <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
              {t.insights.monthlyBurnTrend}
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              {t.insights.monthlyBurnTrendSubtitle}
            </p>
          </div>

          {privacyBlur ? (
            <PrivacyChartPlaceholder className="mt-4 h-[240px] md:h-[260px]" />
          ) : selfDebtItems.length === 0 || debtHistory.length === 0 ? (
            <div className="mt-4 flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[260px]">
              <p className="text-[13px] font-medium text-ink-primary">
                {t.insights.noDebtHistoryTitle}
              </p>
              <p className="mt-1 max-w-[280px] text-[12px] text-ink-muted">
                {t.insights.noDebtHistoryDesc}
              </p>
            </div>
          ) : (
            <div className="mt-4 h-[240px] w-full md:h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={debtHistory}
                  margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
                >
                  <CartesianGrid horizontal vertical={false} stroke={chart.gridStroke} />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v: string) => formatYearMonthShort(v, lang)}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chart.tickFill, fontSize: 12 }}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCurrency(v, currency, lang)}
                    axisLine={false}
                    tickLine={false}
                    width={76}
                    tick={{ fill: chart.tickFill, fontSize: 12 }}
                  />
                  <Tooltip
                    content={<BurnTrendTooltip currency={currency} lang={lang} t={t} />}
                    cursor={{ stroke: chart.cursorStroke, strokeWidth: 1 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="monthlyBurn"
                    stroke={chart.debtBurnLine}
                    strokeWidth={2}
                    dot={
                      debtHistory.length === 1
                        ? { r: 3.5, fill: chart.debtBurnLine, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{
                      r: 4,
                      fill: chart.debtBurnLine,
                      stroke: chart.dotRingStroke,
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
              {t.insights.activeSelfDebtItems}
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              {t.insights.activeSelfDebtItemsSubtitle}
            </p>
          </div>

          {privacyBlur ? (
            <PrivacyChartPlaceholder className="mt-4 h-[240px] md:h-[260px]" />
          ) : selfDebtItems.length === 0 || debtHistory.length === 0 ? (
            <div className="mt-4 flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[260px]">
              <p className="text-[13px] font-medium text-ink-primary">
                {t.insights.noActiveItemsTitle}
              </p>
              <p className="mt-1 max-w-[280px] text-[12px] text-ink-muted">
                {t.insights.noActiveItemsDesc}
              </p>
            </div>
          ) : (
            <div className="mt-4 h-[240px] w-full md:h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={debtHistory}
                  margin={{ top: 20, right: 12, bottom: 4, left: 4 }}
                >
                  <CartesianGrid horizontal vertical={false} stroke={chart.gridStroke} />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v: string) => formatYearMonthShort(v, lang)}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chart.tickFill, fontSize: 12 }}
                    dy={8}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                    tick={{ fill: chart.tickFill, fontSize: 12 }}
                  />
                  <Tooltip
                    content={<ActiveCountTooltip lang={lang} t={t} />}
                    cursor={{ fill: chart.cursorBarFill }}
                  />
                  <Bar
                    dataKey="activeItemCount"
                    fill={chart.debtActiveBar}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  >
                    <LabelList
                      dataKey="activeItemCount"
                      position="top"
                      fill={chart.labelFill}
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
