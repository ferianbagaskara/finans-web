import { describe, expect, it } from 'vitest';
import { createExampleFinanceData } from './exampleData';
import { FinerraDataSchema } from './schema';
import {
  computeSelfDebtHistory,
  evaluateSelfDebtItems,
  selectSelfDebtPreview,
} from './selfDebt';
import { computeMonthlyWealthSeries, computeTierSummaries } from './wealth';

const FORBIDDEN_TERMS_RE =
  /amortiz|net worth|archived|liquidity journey|best month|option b bridge|web app/i;

describe('createExampleFinanceData', () => {
  it('validates against schemaVersion 1 across standard, month-end, and leap-day anchors', () => {
    for (const anchor of ['2026-12-23', '2026-01-31', '2028-02-29']) {
      const data = createExampleFinanceData(anchor);
      const parsed = FinerraDataSchema.safeParse(data);
      expect(parsed.success).toBe(true);
      expect(data.schemaVersion).toBe(1);
      expect(data.meta.currency).toBe('IDR');
      expect(data.meta.updatedAt).toContain(anchor);
    }
  });

  it('populates all 3 liquidity tiers with >=4 accounts in full_liquid and a <=20d maturity', () => {
    const today = '2026-12-23';
    const data = createExampleFinanceData(today);
    const { total, byTier } = computeTierSummaries(data.accounts, data.snapshots, today);

    expect(total).toBeGreaterThan(0);
    expect(byTier.full_liquid.accounts.length).toBeGreaterThanOrEqual(4);
    expect(byTier.full_liquid.hiddenCount).toBeGreaterThanOrEqual(1);
    expect(byTier.semi_liquid.accounts.length).toBeGreaterThanOrEqual(1);
    expect(byTier.non_liquid.accounts.length).toBeGreaterThanOrEqual(1);

    const maturingSoon = byTier.non_liquid.accounts.filter(
      (view) =>
        view.isMaturingSoon &&
        view.daysToMaturity !== null &&
        view.daysToMaturity >= 0 &&
        view.daysToMaturity <= 20,
    );
    expect(maturingSoon.length).toBeGreaterThanOrEqual(1);
  });

  it('generates 14 months of wealth history so 6M, 1Y, and ALL series populate cleanly', () => {
    const today = '2026-12-23';
    const data = createExampleFinanceData(today);

    const series6M = computeMonthlyWealthSeries(data.accounts, data.snapshots, today, '6M');
    const series1Y = computeMonthlyWealthSeries(data.accounts, data.snapshots, today, '1Y');
    const seriesAll = computeMonthlyWealthSeries(data.accounts, data.snapshots, today, 'ALL');

    expect(series6M).toHaveLength(6);
    expect(series1Y).toHaveLength(12);
    expect(seriesAll.length).toBeGreaterThanOrEqual(13);

    for (const point of seriesAll) {
      expect(Number.isFinite(point.total)).toBe(true);
      if (point.momPercent !== null) {
        expect(Number.isFinite(point.momPercent)).toBe(true);
      }
    }

    // Includes both growth and pullback months for Monthly wealth growth bars.
    expect(seriesAll.some((p) => p.momDelta !== null && p.momDelta > 0)).toBe(true);
    expect(seriesAll.some((p) => p.momDelta !== null && p.momDelta < 0)).toBe(true);
  });

  it('includes 4 active self-debt items (top 3 + 1 hidden) and 1 paid_off item with history', () => {
    const today = '2026-12-23';
    const data = createExampleFinanceData(today);
    const views = evaluateSelfDebtItems(data.selfDebtItems, today);

    const active = views.filter((v) => v.status === 'active');
    const paidOff = views.filter((v) => v.status === 'paid_off');

    expect(active).toHaveLength(4);
    expect(paidOff).toHaveLength(1);
    expect(paidOff[0]!.bonusDays).toBeGreaterThan(0);

    const preview = selectSelfDebtPreview(views);
    expect(preview.topItems).toHaveLength(3);
    expect(preview.hiddenCount).toBe(1);

    const history = computeSelfDebtHistory(data.selfDebtItems, today, 'ALL');
    expect(history.length).toBeGreaterThanOrEqual(13);
    for (const point of history) {
      expect(Number.isFinite(point.monthlyBurn)).toBe(true);
      expect(Number.isFinite(point.activeItemCount)).toBe(true);
    }
  });

  it('includes sample snapshot notes on the latest snapshots only', () => {
    const today = '2026-12-23';
    const data = createExampleFinanceData(today);
    const notesOnToday = data.snapshots.filter(
      (s) => s.date === today && typeof s.note === 'string' && s.note.trim().length > 0,
    );
    expect(notesOnToday.length).toBeGreaterThanOrEqual(2);
    expect(notesOnToday.every((s) => (s.note?.length ?? 0) <= 200)).toBe(true);
  });

  it('contains zero forbidden terms in serialized output', () => {
    const serialized = JSON.stringify(createExampleFinanceData('2026-12-23'));
    expect(serialized).not.toMatch(FORBIDDEN_TERMS_RE);
  });
});
