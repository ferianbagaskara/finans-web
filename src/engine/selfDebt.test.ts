import { describe, expect, it } from 'vitest';
import type { SelfDebtItem } from './types';
import {
  closeSelfDebtEarly,
  computeSelfDebtHistory,
  computeSelfDebtTotals,
  evaluateSelfDebtItem,
  evaluateSelfDebtItems,
  formatRemainingMonths,
  reopenSelfDebtItem,
  selectSelfDebtPreview,
} from './selfDebt';

describe('selfDebt', () => {
  it('computes linear daily countdown and remaining months formatting', () => {
    const item: SelfDebtItem = {
      id: 'sd-1',
      name: 'MacBook',
      purchasePrice: 30_000_000,
      boughtDate: '2026-01-01',
      refreshDate: '2026-10-28', // 300 days
    };

    const view = evaluateSelfDebtItem(item, '2026-04-28'); // 117 days elapsed, 183 days left
    expect(view.status).toBe('active');
    expect(view.totalDays).toBe(300);
    expect(view.elapsedDays).toBe(117);
    expect(view.remainingDays).toBe(183);
    expect(view.rawDailyBurn).toBe(100_000);
    expect(view.rawMonthlyBurn).toBe(3_000_000);
    expect(view.remainingAmount).toBe(18_300_000);
    expect(view.paidOffPercent).toBeCloseTo(39, 6);
    expect(view.remainingMonthsLabel).toBe('6.1 mo left');

    expect(formatRemainingMonths(0)).toBe('0 mo');
    expect(formatRemainingMonths(1)).toBe('< 1 mo left');
    expect(formatRemainingMonths(29)).toBe('< 1 mo left');
    expect(formatRemainingMonths(30)).toBe('1.0 mo left');
    expect(formatRemainingMonths(183)).toBe('6.1 mo left');
  });

  it('derives paid_off dynamically when today >= refreshDate with bonusDays', () => {
    const item: SelfDebtItem = {
      id: 'sd-paid',
      name: 'Headphones',
      purchasePrice: 5_000_000,
      boughtDate: '2025-01-01',
      refreshDate: '2026-01-01',
    };

    const onRefresh = evaluateSelfDebtItem(item, '2026-01-01');
    expect(onRefresh.status).toBe('paid_off');
    expect(onRefresh.remainingAmount).toBe(0);
    expect(onRefresh.paidOffPercent).toBe(100);
    expect(onRefresh.bonusDays).toBe(0);

    const afterRefresh = evaluateSelfDebtItem(item, '2026-01-25');
    expect(afterRefresh.status).toBe('paid_off');
    expect(afterRefresh.bonusDays).toBe(24);
  });

  it('handles closed_early realized daily cost and reopenSelfDebtItem cleanly', () => {
    const base: SelfDebtItem = {
      id: 'sd-phone',
      name: 'Phone',
      purchasePrice: 15_000_000,
      boughtDate: '2026-01-01',
      refreshDate: '2027-01-01',
      customTag: 'keep',
    };

    const closed = closeSelfDebtEarly(base, '2026-04-11', 9_000_000); // 100 days
    const view = evaluateSelfDebtItem(closed, '2026-12-22');
    expect(view.status).toBe('closed_early');
    expect(view.remainingAmount).toBe(0);
    expect(view.realizedDailyCost).toBeCloseTo(60_000, 6);
    expect(view.realizedDailyCostRounded).toBe(60_000);

    const reopened = reopenSelfDebtItem(closed);
    expect(reopened.closedEarlyDate).toBeUndefined();
    expect(reopened.resalePrice).toBeUndefined();
    expect(reopened.customTag).toBe('keep');
    expect(evaluateSelfDebtItem(reopened, '2026-06-01').status).toBe('active');
  });

  it('sums rawDailyBurn and rawMonthlyBurn unrounded before rounding once to 2 decimals', () => {
    const items: SelfDebtItem[] = Array.from({ length: 5 }, (_, idx) => ({
      id: `sd-${idx}`,
      name: `Item ${idx}`,
      purchasePrice: 10,
      boughtDate: '2026-12-20',
      refreshDate: '2026-12-27', // 7 days
    }));

    const views = evaluateSelfDebtItems(items, '2026-12-22');
    const totals = computeSelfDebtTotals(views);

    // 5 * (10 / 7) = 7.142857... -> rounds to 7.14 (whereas 5 * 1.43 = 7.15)
    expect(totals.dailyBurn).toBe(7.14);
    // 5 * (300 / 7) = 214.285714... -> rounds to 214.29 (whereas 5 * 42.86 = 214.30)
    expect(totals.monthlyBurn).toBe(214.29);
    expect(totals.activeCount).toBe(5);

    // Classic 3-item check: 3 * (1 / 3) = 1.00 (whereas 3 * 0.33 = 0.99)
    const thirds: SelfDebtItem[] = Array.from({ length: 3 }, (_, idx) => ({
      id: `sd-third-${idx}`,
      name: `Third ${idx}`,
      purchasePrice: 1,
      boughtDate: '2026-12-20',
      refreshDate: '2026-12-23', // 3 days
    }));
    const thirdTotals = computeSelfDebtTotals(
      evaluateSelfDebtItems(thirds, '2026-12-21'),
    );
    expect(thirdTotals.dailyBurn).toBe(1);
    expect(thirdTotals.monthlyBurn).toBe(30);
  });

  it('selects top 3 active items by highest monthly burn plus hiddenCount', () => {
    const items: SelfDebtItem[] = [
      { id: 'a', name: 'Low', purchasePrice: 3_000_000, boughtDate: '2026-01-01', refreshDate: '2027-01-01' },
      { id: 'b', name: 'High', purchasePrice: 36_000_000, boughtDate: '2026-01-01', refreshDate: '2027-01-01' },
      { id: 'c', name: 'Mid1', purchasePrice: 18_000_000, boughtDate: '2026-01-01', refreshDate: '2027-01-01' },
      { id: 'd', name: 'Mid2', purchasePrice: 12_000_000, boughtDate: '2026-01-01', refreshDate: '2027-01-01' },
      { id: 'e', name: 'PaidOff', purchasePrice: 99_000_000, boughtDate: '2025-01-01', refreshDate: '2026-01-01' },
    ];

    const views = evaluateSelfDebtItems(items, '2026-06-01');
    const preview = selectSelfDebtPreview(views, 3);
    expect(preview.topItems.map((v) => v.item.id)).toEqual(['b', 'c', 'd']);
    expect(preview.hiddenCount).toBe(1);
  });

  it('derives deterministic Insights monthly burn and active item count history', () => {
    const items: SelfDebtItem[] = [
      {
        id: 'sd-1',
        name: 'Item 1',
        purchasePrice: 3_000_000, // 300 days -> 10k/day -> 300k/mo
        boughtDate: '2026-09-15',
        refreshDate: '2027-07-12', // 300 days
      },
      {
        id: 'sd-2',
        name: 'Item 2 (closed early in Nov)',
        purchasePrice: 6_000_000, // 300 days -> 20k/day -> 600k/mo
        boughtDate: '2026-10-01',
        refreshDate: '2027-07-28', // 300 days
        closedEarlyDate: '2026-11-20',
      },
      {
        id: 'sd-3',
        name: 'Item 3 (paid off Dec 10)',
        purchasePrice: 1_000_000, // 100 days -> 10k/day -> 300k/mo
        boughtDate: '2026-09-01',
        refreshDate: '2026-12-10', // 100 days
      },
    ];

    const history = computeSelfDebtHistory(items, '2026-12-22', 'ALL');
    expect(history).toEqual([
      // 2026-09-30: sd-1 (300k) + sd-3 (300k) active
      { month: '2026-09', asOfDate: '2026-09-30', monthlyBurn: 600_000, activeItemCount: 2 },
      // 2026-10-31: sd-1 (300k) + sd-2 (600k) + sd-3 (300k) active
      { month: '2026-10', asOfDate: '2026-10-31', monthlyBurn: 1_200_000, activeItemCount: 3 },
      // 2026-11-30: sd-2 closed on Nov 20 -> sd-1 + sd-3 active
      { month: '2026-11', asOfDate: '2026-11-30', monthlyBurn: 600_000, activeItemCount: 2 },
      // 2026-12-22: sd-3 paid off on Dec 10 -> only sd-1 active
      { month: '2026-12', asOfDate: '2026-12-22', monthlyBurn: 300_000, activeItemCount: 1 },
    ]);
  });

  it('handles empty self-debt datasets with zero NaN errors', () => {
    const views = evaluateSelfDebtItems([], '2026-12-22');
    expect(views).toEqual([]);

    const totals = computeSelfDebtTotals(views);
    expect(totals).toEqual({
      activeCount: 0,
      paidOffCount: 0,
      closedEarlyCount: 0,
      remainingSelfDebt: 0,
      activePurchaseValue: 0,
      rawDailyBurnTotal: 0,
      rawMonthlyBurnTotal: 0,
      dailyBurn: 0,
      monthlyBurn: 0,
    });
    expect(Number.isNaN(totals.dailyBurn)).toBe(false);
    expect(Number.isNaN(totals.monthlyBurn)).toBe(false);

    expect(selectSelfDebtPreview(views, 3)).toEqual({ topItems: [], hiddenCount: 0 });
    expect(computeSelfDebtHistory([], '2026-12-22', '6M')).toEqual([]);
  });
});
