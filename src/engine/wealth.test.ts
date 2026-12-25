import { describe, expect, it } from 'vitest';
import { FinerraDataSchema, MAX_SNAPSHOT_NOTE_LENGTH } from './schema';
import type { Account, Snapshot } from './types';
import {
  computeMomPercent,
  computeMonthlyWealthSeries,
  computeTierSummaries,
  computeWealthSummary,
  evaluateMaturity,
  getSnapshotNote,
  upsertSnapshot,
} from './wealth';

const ACCOUNTS: Account[] = [
  { id: 'fl-1', name: 'BCA', tier: 'full_liquid' },
  { id: 'fl-2', name: 'Jago', tier: 'full_liquid' },
  { id: 'fl-3', name: 'Mandiri', tier: 'full_liquid' },
  { id: 'fl-4', name: 'Cash', tier: 'full_liquid' },
  { id: 'sl-1', name: 'Bibit RDPU', tier: 'semi_liquid' },
  {
    id: 'nl-1',
    name: 'Deposito Soon',
    tier: 'non_liquid',
    maturityDate: '2027-01-15',
  },
  {
    id: 'nl-2',
    name: 'Deposito Far',
    tier: 'non_liquid',
    maturityDate: '2027-06-01',
  },
];

describe('wealth', () => {
  it('upserts same-day snapshots per account without duplicating', () => {
    const initial: Snapshot[] = [
      { id: 's1', accountId: 'fl-1', date: '2026-12-22', balance: 10_000_000, extra: true },
    ];
    const updated = upsertSnapshot(initial, {
      accountId: 'fl-1',
      date: '2026-12-22',
      balance: 12_500_000,
    });
    expect(updated).toHaveLength(1);
    expect(updated[0]?.id).toBe('s1');
    expect(updated[0]?.balance).toBe(12_500_000);
    expect(updated[0]?.extra).toBe(true);

    const nextDay = upsertSnapshot(updated, {
      accountId: 'fl-1',
      date: '2026-12-23',
      balance: 13_000_000,
    });
    expect(nextDay).toHaveLength(2);
  });

  it('carries forward untouched accounts across closed months and plots Live Wealth for current month', () => {
    const snapshots: Snapshot[] = [
      { id: 's1', accountId: 'fl-1', date: '2026-10-15', balance: 20_000_000 },
      { id: 's2', accountId: 'nl-1', date: '2026-10-20', balance: 50_000_000 },
      // November: only fl-1 updated; nl-1 must carry forward 50M
      { id: 's3', accountId: 'fl-1', date: '2026-11-28', balance: 25_000_000 },
      // December (current month as of 2026-12-22): live update + ignored future snapshot
      { id: 's4', accountId: 'fl-1', date: '2026-12-22', balance: 30_000_000 },
      { id: 's5', accountId: 'fl-1', date: '2026-12-28', balance: 99_000_000 },
    ];

    const series = computeMonthlyWealthSeries(ACCOUNTS, snapshots, '2026-12-22', 'ALL');
    expect(series).toHaveLength(3);

    expect(series[0]).toMatchObject({
      month: '2026-10',
      asOfDate: '2026-10-31',
      isCurrentMonth: false,
      total: 70_000_000,
      full_liquid: 20_000_000,
      non_liquid: 50_000_000,
      momDelta: null,
      momPercent: null,
    });

    expect(series[1]).toMatchObject({
      month: '2026-11',
      asOfDate: '2026-11-30',
      isCurrentMonth: false,
      total: 75_000_000,
      full_liquid: 25_000_000,
      non_liquid: 50_000_000,
      momDelta: 5_000_000,
    });
    expect(series[1]?.momPercent).toBeCloseTo((5 / 70) * 100, 6);

    expect(series[2]).toMatchObject({
      month: '2026-12',
      asOfDate: '2026-12-22',
      isCurrentMonth: true,
      total: 80_000_000,
      full_liquid: 30_000_000,
      non_liquid: 50_000_000,
      momDelta: 5_000_000,
    });
  });

  it('returns null MoM % when prior month is missing or 0', () => {
    expect(computeMomPercent(10_000_000, null)).toBeNull();
    expect(computeMomPercent(10_000_000, undefined)).toBeNull();
    expect(computeMomPercent(10_000_000, 0)).toBeNull();
    expect(computeMomPercent(11_000_000, 10_000_000)).toBeCloseTo(10, 6);

    const onlyCurrentMonth: Snapshot[] = [
      { id: 's1', accountId: 'fl-1', date: '2026-12-10', balance: 15_000_000 },
    ];
    const summaryMissingPrior = computeWealthSummary(ACCOUNTS, onlyCurrentMonth, '2026-12-22');
    expect(summaryMissingPrior.momDelta).toBeNull();
    expect(summaryMissingPrior.momPercent).toBeNull();

    const zeroPriorMonth: Snapshot[] = [
      { id: 's0', accountId: 'fl-1', date: '2026-11-30', balance: 0 },
      { id: 's1', accountId: 'fl-1', date: '2026-12-22', balance: 15_000_000 },
    ];
    const summaryZeroPrior = computeWealthSummary(ACCOUNTS, zeroPriorMonth, '2026-12-22');
    expect(summaryZeroPrior.momDelta).toBe(15_000_000);
    expect(summaryZeroPrior.momPercent).toBeNull();
  });

  it('flags non_liquid accounts maturing within 30 days or already matured', () => {
    const maturing24Days: Account = {
      id: 'nl-1',
      name: 'Deposito',
      tier: 'non_liquid',
      maturityDate: '2027-01-15',
    };
    const maturing30Days: Account = {
      id: 'nl-30',
      name: 'Deposito 30',
      tier: 'non_liquid',
      maturityDate: '2027-01-21',
    };
    const maturing31Days: Account = {
      id: 'nl-31',
      name: 'Deposito 31',
      tier: 'non_liquid',
      maturityDate: '2027-01-22',
    };
    const alreadyMatured: Account = {
      id: 'nl-past',
      name: 'Deposito Past',
      tier: 'non_liquid',
      maturityDate: '2026-12-20',
    };
    const fullLiquidWithDate: Account = {
      id: 'fl-mat',
      name: 'Liquid',
      tier: 'full_liquid',
      maturityDate: '2026-12-25',
    };

    expect(evaluateMaturity(maturing24Days, '2026-12-22')).toEqual({
      isMaturingSoon: true,
      daysToMaturity: 24,
    });
    expect(evaluateMaturity(maturing30Days, '2026-12-22')).toEqual({
      isMaturingSoon: true,
      daysToMaturity: 30,
    });
    expect(evaluateMaturity(maturing31Days, '2026-12-22')).toEqual({
      isMaturingSoon: false,
      daysToMaturity: 31,
    });
    expect(evaluateMaturity(alreadyMatured, '2026-12-22')).toEqual({
      isMaturingSoon: true,
      daysToMaturity: -2,
    });
    expect(evaluateMaturity(fullLiquidWithDate, '2026-12-22')).toEqual({
      isMaturingSoon: false,
      daysToMaturity: 3,
    });
  });

  it('selects top 3 accounts per tier sorted by balance and reports hiddenCount', () => {
    const snapshots: Snapshot[] = [
      { id: '1', accountId: 'fl-1', date: '2026-12-22', balance: 10_000_000 },
      { id: '2', accountId: 'fl-2', date: '2026-12-22', balance: 40_000_000 },
      { id: '3', accountId: 'fl-3', date: '2026-12-22', balance: 25_000_000 },
      { id: '4', accountId: 'fl-4', date: '2026-12-22', balance: 5_000_000 },
      { id: '5', accountId: 'sl-1', date: '2026-12-22', balance: 20_000_000 },
    ];

    const { total, byTier } = computeTierSummaries(ACCOUNTS, snapshots, '2026-12-22');
    expect(total).toBe(100_000_000);
    expect(byTier.full_liquid.total).toBe(80_000_000);
    expect(byTier.full_liquid.sharePercent).toBeCloseTo(80, 6);
    expect(byTier.full_liquid.topAccounts.map((a) => a.account.id)).toEqual([
      'fl-2',
      'fl-3',
      'fl-1',
    ]);
    expect(byTier.full_liquid.hiddenCount).toBe(1);
    expect(byTier.semi_liquid.hiddenCount).toBe(0);
  });

  it('handles empty accounts and snapshots with zero NaN or division-by-zero errors', () => {
    const summary = computeWealthSummary([], [], '2026-12-22');
    expect(summary.total).toBe(0);
    expect(summary.momDelta).toBeNull();
    expect(summary.momPercent).toBeNull();
    for (const tier of ['full_liquid', 'semi_liquid', 'non_liquid'] as const) {
      expect(summary.byTier[tier].total).toBe(0);
      expect(summary.byTier[tier].sharePercent).toBe(0);
      expect(Number.isNaN(summary.byTier[tier].sharePercent)).toBe(false);
      expect(summary.byTier[tier].accounts).toEqual([]);
      expect(summary.byTier[tier].topAccounts).toEqual([]);
      expect(summary.byTier[tier].hiddenCount).toBe(0);
    }

    expect(computeMonthlyWealthSeries([], [], '2026-12-22', 'ALL')).toEqual([]);
  });

  it('resolves latest-snapshot note only, supports notes map, omits empty notes, and validates 200-char bound', () => {
    // Backward compatibility: snapshot without note/notes loads cleanly
    const legacyParse = FinerraDataSchema.safeParse({
      schemaVersion: 1,
      meta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z' },
      accounts: [{ id: 'fl-1', name: 'BCA', tier: 'full_liquid' }],
      snapshots: [{ id: 's1', accountId: 'fl-1', date: '2026-11-30', balance: 1_000_000 }],
      selfDebtItems: [],
    });
    expect(legacyParse.success).toBe(true);

    // 200-char cap enforced in schema
    const tooLongParse = FinerraDataSchema.safeParse({
      schemaVersion: 1,
      meta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z' },
      accounts: [{ id: 'fl-1', name: 'BCA', tier: 'full_liquid' }],
      snapshots: [
        {
          id: 's1',
          accountId: 'fl-1',
          date: '2026-11-30',
          balance: 1_000_000,
          notes: { 'fl-1': 'a'.repeat(MAX_SNAPSHOT_NOTE_LENGTH + 1) },
        },
      ],
      selfDebtItems: [],
    });
    expect(tooLongParse.success).toBe(false);

    // Resolves from snapshot.notes[accountId] as well as snapshot.note
    const mapSnap: Snapshot = {
      id: 's-map',
      accountId: 'fl-1',
      date: '2026-11-30',
      balance: 10_000_000,
      notes: { 'fl-1': '  Salary deposit  ' },
    };
    expect(getSnapshotNote(mapSnap)).toBe('Salary deposit');

    const withOlderNote = computeTierSummaries(
      ACCOUNTS,
      [mapSnap],
      '2026-12-22',
    );
    expect(
      withOlderNote.byTier.full_liquid.accounts.find((a) => a.account.id === 'fl-1')?.note,
    ).toBe('Salary deposit');

    // Blank newest snapshot yields null (does NOT carry forward earlier month's note)
    const blankNewest: Snapshot = {
      id: 's-new',
      accountId: 'fl-1',
      date: '2026-12-22',
      balance: 11_000_000,
    };
    const withBlankNewest = computeTierSummaries(
      ACCOUNTS,
      [mapSnap, blankNewest],
      '2026-12-22',
    );
    expect(
      withBlankNewest.byTier.full_liquid.accounts.find((a) => a.account.id === 'fl-1')?.note,
    ).toBeNull();

    // upsertSnapshot trims and omits empty notes; clearing deletes note & notes
    const createdEmpty = upsertSnapshot([], {
      accountId: 'fl-1',
      date: '2026-12-22',
      balance: 5_000_000,
      note: '   ',
    });
    expect('note' in createdEmpty[0]!).toBe(false);

    const createdWithNote = upsertSnapshot([], {
      accountId: 'fl-1',
      date: '2026-12-22',
      balance: 5_000_000,
      note: '  Paid insurance  ',
    });
    expect(createdWithNote[0]?.note).toBe('Paid insurance');

    const cleared = upsertSnapshot(
      [
        {
          id: 's-old',
          accountId: 'fl-1',
          date: '2026-12-22',
          balance: 5_000_000,
          note: 'Old note',
          notes: { 'fl-1': 'Old map note' },
        },
      ],
      {
        accountId: 'fl-1',
        date: '2026-12-22',
        balance: 6_000_000,
        note: '  ',
      },
    );
    expect('note' in cleared[0]!).toBe(false);
    expect('notes' in cleared[0]!).toBe(false);
  });
});
