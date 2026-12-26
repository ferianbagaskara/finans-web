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
import { DEFAULT_CURRENCY, type CurrencyCode } from '../engine/currency';
import { todayISODate } from '../engine/dates';
import {
  computeSelfDebtTotals,
  evaluateSelfDebtItems,
  selectSelfDebtPreview,
} from '../engine/selfDebt';
import { LIQUIDITY_TIERS, type MonthlyWealthPoint } from '../engine/types';
import { computeMonthlyWealthSeries, computeWealthSummary } from '../engine/wealth';
import { PrivacyChartPlaceholder } from '../components/PrivacyChartPlaceholder';
import { PrivacyValue } from '../components/PrivacyValue';
import { RangePills } from '../components/RangePills';
import type { Language, TranslationDict } from '../i18n';
import {
  formatCompactCurrency,
  formatCurrency,
  formatPercent,
  formatRemainingMonthsLabel,
  formatShortDate,
  formatSignedCurrency,
  formatSignedPercent,
  formatYearMonthLong,
  formatYearMonthShort,
  getTierMeta,
} from '../lib/format';
import { getChartPalette } from '../lib/theme';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';
import { useThemeStore } from '../store/useThemeStore';

interface OverviewTooltipPayloadItem {
  payload?: MonthlyWealthPoint;
}

interface OverviewTooltipProps {
  active?: boolean;
  payload?: readonly OverviewTooltipPayloadItem[];
  currency: CurrencyCode;
  lang: Language;
  t: TranslationDict;
}

const WealthTooltip: React.FC<OverviewTooltipProps> = ({
  active,
  payload,
  currency,
  lang,
  t,
}) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-border-hairline bg-elevated p-3 text-[12px] text-ink-primary">
      <p className="font-semibold text-ink-primary">
        {formatYearMonthLong(point.month, lang)}
        {point.isCurrentMonth ? (
          <span className="ml-1.5 font-normal text-ink-muted">{t.overview.liveTag}</span>
        ) : null}
      </p>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-6 border-b border-border-hairline pb-1 font-semibold">
          <span>{t.overview.totalWealth}</span>
          <span className="whitespace-nowrap">{formatCurrency(point.total, currency, lang)}</span>
        </div>
        {LIQUIDITY_TIERS.map((tier) => {
          const meta = getTierMeta(tier, lang);
          return (
            <div key={tier} className="flex items-center justify-between gap-6">
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.fill }}
                  aria-hidden="true"
                />
                {meta.label}
              </span>
              <span className="font-medium whitespace-nowrap text-ink-primary">
                {formatCurrency(point[tier], currency, lang)}
              </span>
            </div>
          );
        })}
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
  const { lang, t } = useI18n();
  const accounts = useFinerraStore((s) => s.data.accounts);
  const snapshots = useFinerraStore((s) => s.data.snapshots);
  const selfDebtItems = useFinerraStore((s) => s.data.selfDebtItems);
  const currency = useFinerraStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);
  const insightsRange = useFinerraStore((s) => s.insightsRange);
  const setInsightsRange = useFinerraStore((s) => s.setInsightsRange);
  const setActiveTab = useFinerraStore((s) => s.setActiveTab);
  const privacyBlur = useFinerraStore((s) => s.privacyBlur);
  const theme = useThemeStore((s) => s.theme);
  const chart = useMemo(() => getChartPalette(theme), [theme]);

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
      <div>
        <h1 className="text-[20px] leading-tight font-bold tracking-[-0.02em] text-ink-primary">
          {t.nav.overview}
        </h1>
      </div>

      {/* 3 KPI Cards */}
      <section aria-label={t.overview.keyMetricsAria} className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-medium text-ink-muted">{t.overview.totalWealth}</h2>
            {summary.momPercent !== null ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  momPositive
                    ? 'bg-badge-up-bg text-badge-up-ink'
                    : 'bg-badge-down-bg text-badge-down-ink'
                }`}
              >
                <PrivacyValue>{formatSignedPercent(summary.momPercent, 1, lang)}</PrivacyValue>{' '}
                {t.overview.momSuffix}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-ink-muted tabular-nums">—</span>
            )}
          </div>
          <p className="mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap text-ink-primary tabular-nums sm:text-[26px] md:text-[20px] lg:text-[26px] xl:text-[30px]">
            <PrivacyValue>{formatCurrency(summary.total, currency, lang)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted tabular-nums">
            {t.overview.asOf(formatShortDate(summary.asOfDate, lang))}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">{t.overview.monthlyGrowth}</h2>
          <p
            className={`mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap tabular-nums sm:text-[26px] md:text-[20px] lg:text-[26px] xl:text-[30px] ${
              summary.momDelta === null
                ? 'text-ink-primary'
                : deltaPositive
                  ? 'text-delta-up'
                  : 'text-delta-down'
            }`}
          >
            <PrivacyValue>
              {summary.momDelta === null
                ? '—'
                : formatSignedCurrency(summary.momDelta, currency, lang)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            {summary.momDelta === null ? t.overview.noPriorMonth : t.overview.vsPriorMonth}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-medium text-ink-muted">{t.overview.activeSelfDebt}</h2>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-muted tabular-nums">
              <span
                className="h-2 w-2 rounded-full bg-debt-walnut"
                aria-hidden="true"
              />
              {t.overview.itemCount(debtTotals.activeCount)}
            </span>
          </div>
          <p className="mt-2 text-[24px] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap text-ink-primary tabular-nums sm:text-[26px] md:text-[20px] lg:text-[26px] xl:text-[30px]">
            <PrivacyValue>
              {formatCurrency(debtTotals.remainingSelfDebt, currency, lang)}
            </PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            {t.overview.monthlyBurn} ·{' '}
            <PrivacyValue className="font-medium whitespace-nowrap text-ink-primary">
              {formatCompactCurrency(debtTotals.monthlyBurn, currency, lang)}
              {t.common.perMonth}
            </PrivacyValue>
          </p>
        </div>
      </section>

      {/* Total Wealth Single-Line Chart */}
      <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
              {t.overview.totalWealth}
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              {t.overview.totalWealthChartSubtitle}
            </p>
          </div>
          <RangePills
            value={insightsRange}
            onChange={setInsightsRange}
            ariaLabel={t.overview.totalWealthRangeAria}
          />
        </div>

        {privacyBlur ? (
          <PrivacyChartPlaceholder className="mt-5 h-[240px] md:h-[280px]" />
        ) : snapshots.length === 0 || wealthSeries.length === 0 ? (
          <div className="mt-5 flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline px-6 text-center md:h-[280px]">
            <p className="text-[14px] font-medium text-ink-primary">
              {t.overview.noSnapshotsTitle}
            </p>
            <p className="mt-1 max-w-[360px] text-[12px] text-ink-muted">
              {t.overview.noSnapshotsDesc}
            </p>
            {accounts.length === 0 && onOpenAddAccount ? (
              <button
                type="button"
                onClick={onOpenAddAccount}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t.overview.addFirstAccount}
              </button>
            ) : accounts.length > 0 && onOpenBulkUpdate ? (
              <button
                type="button"
                onClick={onOpenBulkUpdate}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t.shell.updateBalances}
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
                  stroke={chart.gridStroke}
                  strokeDasharray="0"
                />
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
                  content={<WealthTooltip currency={currency} lang={lang} t={t} />}
                  cursor={{ stroke: chart.cursorStroke, strokeWidth: 1 }}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  name={t.overview.totalWealth}
                  stroke={chart.totalLine}
                  strokeWidth={2}
                  dot={
                    wealthSeries.length === 1
                      ? { r: 4, fill: chart.totalLine, stroke: chart.dotRingStroke, strokeWidth: 2 }
                      : false
                  }
                  activeDot={{
                    r: 4,
                    fill: chart.totalLine,
                    stroke: chart.dotRingStroke,
                    strokeWidth: 2,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Bottom 2-Column Preview Grid */}
      <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-2">
        {/* Accounts by liquidity */}
        <section className="flex flex-col rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <div className="flex items-center justify-between gap-2 pb-4">
            <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
              {t.overview.accountsByLiquidity}
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('wealth')}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium text-ink-muted hover:bg-subtle hover:text-ink-primary"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {accounts.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline p-6 text-center">
              <p className="text-[13px] text-ink-muted">{t.overview.noAccountsYet}</p>
              {onOpenAddAccount && (
                <button
                  type="button"
                  onClick={onOpenAddAccount}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.overview.addFirstAccount}
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border-hairline">
              {LIQUIDITY_TIERS.map((tier) => {
                const tierSummary = summary.byTier[tier];
                const meta = getTierMeta(tier, lang);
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
                      <span className="text-[13px] font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                        <PrivacyValue>{formatCurrency(tierSummary.total, currency, lang)}</PrivacyValue>
                      </span>
                    </div>

                    {tierSummary.topAccounts.length === 0 ? (
                      <p className="mt-2 pl-4.5 text-[12px] text-ink-muted">
                        {t.overview.noAccountsInTier}
                      </p>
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
                            <span className="shrink-0 font-medium whitespace-nowrap text-ink-primary tabular-nums">
                              <PrivacyValue>{formatCurrency(view.balance, currency, lang)}</PrivacyValue>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {tierSummary.hiddenCount > 0 && (
                      <p className="mt-1.5 pl-4.5 text-[12px] font-medium text-ink-muted tabular-nums">
                        {t.overview.moreAccounts(tierSummary.hiddenCount)}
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
                {t.overview.selfDebtCardTitle}
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                {t.overview.selfDebtCardSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('self_debt')}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium text-ink-muted hover:bg-subtle hover:text-ink-primary"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {debtPreview.topItems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline p-6 text-center">
              <p className="text-[13px] text-ink-muted">{t.overview.noActiveDebtYet}</p>
              {onOpenAddPurchase && (
                <button
                  type="button"
                  onClick={onOpenAddPurchase}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-canvas"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.overview.addFirstPurchase}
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
                      <span className="shrink-0 text-[13px] font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                        <PrivacyValue>{formatCurrency(view.monthlyBurn, currency, lang)}</PrivacyValue>
                        <span className="font-normal text-ink-muted">{t.common.perMonth}</span>
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full rounded-full bg-debt-walnut"
                        style={{ width: `${clampedPct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-ink-muted tabular-nums">
                      <span>
                        {t.overview.paidOffPercent(formatPercent(view.paidOffPercent, 1, lang))}
                      </span>
                      <span className="font-medium text-ink-primary">
                        {formatRemainingMonthsLabel(view.remainingDays, lang)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {debtPreview.hiddenCount > 0 && (
            <p className="mt-3 border-t border-border-hairline pt-3 text-[12px] font-medium text-ink-muted tabular-nums">
              {t.overview.moreItems(debtPreview.hiddenCount)}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
