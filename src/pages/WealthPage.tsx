import React, { useMemo } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { DEFAULT_CURRENCY } from '../engine/currency';
import { todayISODate } from '../engine/dates';
import { LIQUIDITY_TIERS, type Account, type LiquidityTier } from '../engine/types';
import { computeWealthSummary } from '../engine/wealth';
import { PrivacyValue } from '../components/PrivacyValue';
import { formatCurrency, formatPercent, formatShortDate, getTierMeta } from '../lib/format';
import { useFinansStore } from '../store/useFinansStore';
import { useI18n } from '../store/useLanguageStore';

interface WealthPageProps {
  onOpenAddAccount?: (defaultTier?: LiquidityTier) => void;
  onEditAccount?: (account: Account) => void;
}

export const WealthPage: React.FC<WealthPageProps> = ({
  onOpenAddAccount,
  onEditAccount,
}) => {
  const { lang, t } = useI18n();
  const accounts = useFinansStore((s) => s.data.accounts);
  const snapshots = useFinansStore((s) => s.data.snapshots);
  const currency = useFinansStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);

  const today = todayISODate();

  const summary = useMemo(
    () => computeWealthSummary(accounts, snapshots, today),
    [accounts, snapshots, today],
  );

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Wealth Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-semibold tracking-[-0.01em] text-ink-primary md:text-[20px]">
            {t.wealth.title}
          </h1>
          <p className="mt-0.5 text-[12px] text-ink-muted">{t.wealth.subtitle}</p>
        </div>
        {onOpenAddAccount && (
          <button
            type="button"
            onClick={() => onOpenAddAccount()}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-cta-marigold px-4 py-2 text-[13px] font-semibold text-ink-on-bright transition-colors hover:bg-[#E5A91E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-slate"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.wealth.addAccount}</span>
          </button>
        )}
      </div>

      {/* 4 KPI Cards (Wealth-only) */}
      <section
        aria-label={t.wealth.summaryAria}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
          <h2 className="text-[12px] font-medium text-ink-muted">{t.wealth.totalWealth}</h2>
          <p className="mt-2 text-[20px] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap text-ink-primary tabular-nums sm:text-[21px] lg:text-[18px] xl:text-[22px]">
            <PrivacyValue>{formatCurrency(summary.total, currency, lang)}</PrivacyValue>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted tabular-nums">
            {t.wealth.accountCount(accounts.length)} ·{' '}
            {formatShortDate(summary.asOfDate, lang)}
          </p>
        </div>

        {LIQUIDITY_TIERS.map((tier) => {
          const tierSummary = summary.byTier[tier];
          const meta = getTierMeta(tier, lang);
          return (
            <div
              key={tier}
              className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-[12px] font-medium text-ink-muted">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: meta.fill }}
                    aria-hidden="true"
                  />
                  {meta.label}
                </h2>
                <span className="text-[12px] font-medium text-ink-muted tabular-nums">
                  {formatPercent(tierSummary.sharePercent, 1, lang)}
                </span>
              </div>
              <p className="mt-2 text-[20px] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap text-ink-primary tabular-nums sm:text-[21px] lg:text-[18px] xl:text-[22px]">
                <PrivacyValue>{formatCurrency(tierSummary.total, currency, lang)}</PrivacyValue>
              </p>
              <p className="mt-1.5 text-[12px] text-ink-muted">{meta.description}</p>
            </div>
          );
        })}
      </section>

      {/* Liquidity Allocation 100% Segmented Bar */}
      <section className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
            {t.wealth.liquidityAllocation}
          </h2>
        </div>

        <div
          role="img"
          aria-label={t.wealth.liquidityAllocationAria}
          className="mt-4 flex h-10 w-full overflow-hidden rounded-full bg-canvas"
        >
          {summary.total > 0 ? (
            LIQUIDITY_TIERS.map((tier) => {
              const tierSummary = summary.byTier[tier];
              const meta = getTierMeta(tier, lang);
              if (tierSummary.sharePercent <= 0) return null;
              const showLabel = tierSummary.sharePercent >= 12;
              return (
                <div
                  key={tier}
                  style={{
                    width: `${tierSummary.sharePercent}%`,
                    backgroundColor: meta.fill,
                  }}
                  title={`${meta.label}: ${formatPercent(tierSummary.sharePercent, 1, lang)} (${formatCurrency(tierSummary.total, currency, lang)})`}
                  className="flex h-full items-center justify-center overflow-hidden px-2 text-[12px] font-semibold text-ink-on-bright tabular-nums"
                >
                  {showLabel && (
                    <span className="truncate">
                      {meta.shortLabel} {formatPercent(tierSummary.sharePercent, 0, lang)}
                    </span>
                  )}
                </div>
              );
            })
          ) : (
            <div className="flex h-full w-full items-center justify-center px-3 text-[12px] text-ink-muted">
              {accounts.length === 0
                ? t.wealth.emptySplitNoAccounts
                : t.wealth.emptySplitNoSnapshots}
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {LIQUIDITY_TIERS.map((tier) => {
            const tierSummary = summary.byTier[tier];
            const meta = getTierMeta(tier, lang);
            return (
              <div
                key={tier}
                className="flex items-center justify-between gap-2 rounded-xl border border-border-hairline px-3 py-2 text-[12px]"
              >
                <span className="inline-flex items-center gap-2 font-medium text-ink-primary">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: meta.fill }}
                    aria-hidden="true"
                  />
                  {meta.label}
                </span>
                <span className="text-ink-muted tabular-nums">
                  <PrivacyValue className="font-semibold text-ink-primary">
                    {formatPercent(tierSummary.sharePercent, 1, lang)}
                  </PrivacyValue>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3 Tier Account Tables */}
      <div className="flex flex-col gap-4">
        {LIQUIDITY_TIERS.map((tier) => {
          const tierSummary = summary.byTier[tier];
          const meta = getTierMeta(tier, lang);

          return (
            <section
              key={tier}
              className="rounded-2xl border border-border-hairline bg-surface p-5 md:rounded-3xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: meta.fill }}
                    aria-hidden="true"
                  />
                  <h2 className="text-[15px] font-semibold text-ink-primary md:text-[16px]">
                    {meta.label}
                  </h2>
                  <span className="text-[12px] text-ink-muted tabular-nums">
                    {t.wealth.accountCount(tierSummary.accounts.length)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                    <PrivacyValue>{formatCurrency(tierSummary.total, currency, lang)}</PrivacyValue>
                  </span>
                  {onOpenAddAccount && (
                    <button
                      type="button"
                      onClick={() => onOpenAddAccount(tier)}
                      aria-label={t.wealth.addToTierAria(meta.label)}
                      className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink-primary"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.common.add}</span>
                    </button>
                  )}
                </div>
              </div>

              {tierSummary.accounts.length === 0 ? (
                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-border-hairline p-5 text-[13px] text-ink-muted sm:flex-row sm:items-center">
                  <span>{t.wealth.noAccountsInTier(meta.label)}</span>
                  {onOpenAddAccount && (
                    <button
                      type="button"
                      onClick={() => onOpenAddAccount(tier)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-primary hover:bg-canvas"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.wealth.addAccount}
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border-hairline">
                  <table className="w-full border-collapse text-left text-[13px] md:text-[14px]">
                    <thead>
                      <tr className="border-b border-border-hairline bg-canvas text-[11px] font-medium text-ink-muted md:text-[12px]">
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          {t.wealth.colAccount}
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">
                          {t.wealth.colUpdated}
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-2.5 text-right font-medium whitespace-nowrap"
                        >
                          {t.wealth.colBalance}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-hairline">
                      {tierSummary.accounts.map((view) => (
                        <tr key={view.account.id} className="hover:bg-canvas/50">
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              {onEditAccount ? (
                                <button
                                  type="button"
                                  onClick={() => onEditAccount(view.account)}
                                  className="group inline-flex cursor-pointer items-center gap-1.5 text-left font-medium text-ink-primary hover:underline"
                                >
                                  <span>{view.account.name}</span>
                                  <Pencil
                                    className="h-3 w-3 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                                    aria-hidden="true"
                                  />
                                </button>
                              ) : (
                                <span className="font-medium text-ink-primary">
                                  {view.account.name}
                                </span>
                              )}
                              {view.account.category && (
                                <span className="text-[12px] text-ink-muted">
                                  {view.account.category}
                                </span>
                              )}
                              {tier === 'non_liquid' && view.isMaturingSoon && (
                                <span className="inline-flex items-center rounded-full bg-tier-non px-2.5 py-0.5 text-[11px] font-semibold text-ink-on-bright tabular-nums whitespace-nowrap">
                                  {view.daysToMaturity !== null && view.daysToMaturity <= 0
                                    ? t.wealth.matured
                                    : t.wealth.maturesInDays(view.daysToMaturity ?? 0)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-ink-muted tabular-nums whitespace-nowrap">
                            {formatShortDate(view.updatedAt, lang)}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-ink-primary tabular-nums whitespace-nowrap">
                            <PrivacyValue>{formatCurrency(view.balance, currency, lang)}</PrivacyValue>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-border-hairline bg-canvas/60 font-semibold text-ink-primary">
                        <td className="px-4 py-2.5" colSpan={2}>
                          {t.wealth.tierTotal(meta.label)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                          <PrivacyValue>{formatCurrency(tierSummary.total, currency, lang)}</PrivacyValue>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
