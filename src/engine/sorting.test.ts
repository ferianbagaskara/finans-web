import { describe, expect, it } from 'vitest';
import {
  sortSelfDebtViews,
  sortWealthAccounts,
  toggleSortState,
  type SelfDebtSortKey,
  type SortState,
  type WealthSortKey,
} from './sorting';
import type { AccountBalanceView, SelfDebtItemView } from './types';

const makeWealthView = (
  id: string,
  name: string,
  balance: number,
  updatedAt: string | null,
): AccountBalanceView => ({
  account: { id, name, tier: 'full_liquid' },
  balance,
  updatedAt,
  note: null,
  isMaturingSoon: false,
  daysToMaturity: null,
});

const makeSelfDebtView = (
  id: string,
  name: string,
  boughtDate: string,
  purchasePrice: number,
  remainingAmount: number,
  rawMonthlyBurn: number,
  rawDailyBurn: number,
  remainingDays: number,
): SelfDebtItemView => ({
  item: {
    id,
    name,
    purchasePrice,
    boughtDate,
    refreshDate: '2028-01-01',
  },
  status: 'active',
  totalDays: 365,
  elapsedDays: 365 - remainingDays,
  remainingDays,
  rawDailyBurn,
  rawMonthlyBurn,
  dailyBurn: Math.round(rawDailyBurn * 100) / 100,
  monthlyBurn: Math.round(rawMonthlyBurn * 100) / 100,
  remainingAmount,
  paidOffPercent: ((365 - remainingDays) / 365) * 100,
  remainingMonthsLabel: `${(remainingDays / 30).toFixed(1)} mo left`,
  bonusDays: 0,
  realizedDailyCost: null,
  realizedDailyCostRounded: null,
});

describe('sorting', () => {
  it('cycles toggleSortState null -> asc -> desc -> null and resets on new key', () => {
    let state: SortState<WealthSortKey> | null = null;
    state = toggleSortState(state, 'balance');
    expect(state).toEqual({ key: 'balance', direction: 'asc' });

    state = toggleSortState(state, 'balance');
    expect(state).toEqual({ key: 'balance', direction: 'desc' });

    state = toggleSortState(state, 'balance');
    expect(state).toBeNull();

    state = toggleSortState({ key: 'balance', direction: 'desc' }, 'account');
    expect(state).toEqual({ key: 'account', direction: 'asc' });
  });

  it('sorts wealth accounts by account, updatedAt (null always last), and balance', () => {
    const accounts: AccountBalanceView[] = [
      makeWealthView('a1', 'SeaBank', 5_000_000, '2026-12-20'),
      makeWealthView('a2', 'BCA', 20_000_000, null),
      makeWealthView('a3', 'jago', 12_000_000, '2026-12-24'),
      makeWealthView('a4', 'Mandiri', 12_000_000, '2026-11-30'),
    ];

    // Default preserves input order
    expect(sortWealthAccounts(accounts, null).map((a) => a.account.id)).toEqual([
      'a1',
      'a2',
      'a3',
      'a4',
    ]);

    // Account name (case-insensitive)
    expect(
      sortWealthAccounts(accounts, { key: 'account', direction: 'asc' }).map(
        (a) => a.account.id,
      ),
    ).toEqual(['a2', 'a3', 'a4', 'a1']);
    expect(
      sortWealthAccounts(accounts, { key: 'account', direction: 'desc' }).map(
        (a) => a.account.id,
      ),
    ).toEqual(['a1', 'a4', 'a3', 'a2']);

    // Updated date: null stays last in BOTH asc and desc
    expect(
      sortWealthAccounts(accounts, { key: 'updatedAt', direction: 'asc' }).map(
        (a) => a.account.id,
      ),
    ).toEqual(['a4', 'a1', 'a3', 'a2']);
    expect(
      sortWealthAccounts(accounts, { key: 'updatedAt', direction: 'desc' }).map(
        (a) => a.account.id,
      ),
    ).toEqual(['a3', 'a1', 'a4', 'a2']);

    // Balance (tie-break by account name asc)
    expect(
      sortWealthAccounts(accounts, { key: 'balance', direction: 'asc' }).map(
        (a) => a.account.id,
      ),
    ).toEqual(['a1', 'a3', 'a4', 'a2']);
    expect(
      sortWealthAccounts(accounts, { key: 'balance', direction: 'desc' }).map(
        (a) => a.account.id,
      ),
    ).toEqual(['a2', 'a3', 'a4', 'a1']);
  });

  it('sorts self-debt views across all 7 columns plus default order', () => {
    const items: SelfDebtItemView[] = [
      makeSelfDebtView('sd-1', 'Phone', '2026-06-01', 15_000_000, 9_000_000, 750_000, 25_000, 180),
      makeSelfDebtView('sd-2', 'Laptop', '2026-02-01', 24_000_000, 16_000_000, 1_000_000, 33_333.33, 300),
      makeSelfDebtView('sd-3', 'Audio', '2026-09-01', 4_500_000, 1_200_000, 250_000, 8_333.33, 60),
    ];

    // Default active order: monthly burn desc
    expect(sortSelfDebtViews(items, null, 'active').map((v) => v.item.id)).toEqual([
      'sd-2',
      'sd-1',
      'sd-3',
    ]);

    // Default paid_off order: bought date desc
    expect(sortSelfDebtViews(items, null, 'paid_off').map((v) => v.item.id)).toEqual([
      'sd-3',
      'sd-1',
      'sd-2',
    ]);

    const cases: Array<{ key: SelfDebtSortKey; ascIds: string[] }> = [
      { key: 'item', ascIds: ['sd-3', 'sd-2', 'sd-1'] },
      { key: 'boughtDate', ascIds: ['sd-2', 'sd-1', 'sd-3'] },
      { key: 'price', ascIds: ['sd-3', 'sd-1', 'sd-2'] },
      { key: 'remaining', ascIds: ['sd-3', 'sd-1', 'sd-2'] },
      { key: 'monthlyBurn', ascIds: ['sd-3', 'sd-1', 'sd-2'] },
      { key: 'dailyBurn', ascIds: ['sd-3', 'sd-1', 'sd-2'] },
      { key: 'progress', ascIds: ['sd-3', 'sd-1', 'sd-2'] },
    ];

    for (const c of cases) {
      expect(
        sortSelfDebtViews(items, { key: c.key, direction: 'asc' }, 'active').map(
          (v) => v.item.id,
        ),
        `asc ${c.key}`,
      ).toEqual(c.ascIds);
      expect(
        sortSelfDebtViews(items, { key: c.key, direction: 'desc' }, 'active').map(
          (v) => v.item.id,
        ),
        `desc ${c.key}`,
      ).toEqual(c.ascIds.slice().reverse());
    }
  });
});
