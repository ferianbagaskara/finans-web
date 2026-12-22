import { describe, expect, it } from 'vitest';
import { createSampleFinansData, parseFinansData, safeParseFinansData } from './schema';

describe('schema', () => {
  it('validates schemaVersion 1 and preserves unknown fields gracefully', () => {
    const raw = {
      schemaVersion: 1,
      extraRootFlag: 'keep-me',
      meta: {
        revision: 4,
        updatedAt: '2026-12-22T10:00:00.000Z',
        currency: 'IDR',
        customClient: 'finans-cli',
      },
      accounts: [
        {
          id: 'acc-1',
          name: 'BCA',
          tier: 'full_liquid',
          bankCode: '014',
        },
      ],
      snapshots: [
        {
          id: 'snap-1',
          accountId: 'acc-1',
          date: '2026-12-22',
          balance: 15_000_000,
          source: 'manual',
        },
      ],
      selfDebtItems: [
        {
          id: 'sd-1',
          name: 'Laptop',
          purchasePrice: 20_000_000,
          boughtDate: '2026-01-01',
          refreshDate: '2029-01-01',
          serialNumber: 'ABC-123',
        },
      ],
    };

    const parsed = parseFinansData(raw);
    expect(parsed.extraRootFlag).toBe('keep-me');
    expect(parsed.meta.customClient).toBe('finans-cli');
    expect(parsed.accounts[0]?.bankCode).toBe('014');
    expect(parsed.snapshots[0]?.source).toBe('manual');
    expect(parsed.selfDebtItems[0]?.serialNumber).toBe('ABC-123');
  });

  it('rejects invalid schemaVersion, invalid dates, and broken self-debt date order', () => {
    const base = createSampleFinansData('2026-12-22');

    expect(
      safeParseFinansData({ ...base, schemaVersion: 2 }).success,
    ).toBe(false);

    expect(
      safeParseFinansData({
        ...base,
        snapshots: [
          { id: 'bad', accountId: 'acc-bca', date: '2026-02-29', balance: 100 },
        ],
      }).success,
    ).toBe(false);

    expect(
      safeParseFinansData({
        ...base,
        selfDebtItems: [
          {
            id: 'bad-sd',
            name: 'Invalid',
            purchasePrice: 1_000_000,
            boughtDate: '2026-06-01',
            refreshDate: '2026-06-01',
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      safeParseFinansData({
        ...base,
        selfDebtItems: [
          {
            id: 'bad-closed',
            name: 'Invalid Close',
            purchasePrice: 1_000_000,
            boughtDate: '2026-06-10',
            refreshDate: '2027-06-10',
            closedEarlyDate: '2026-06-01',
          },
        ],
      }).success,
    ).toBe(false);
  });

  it('generates realistic IDR sample data anchored to today', () => {
    const sample = createSampleFinansData('2026-12-22');
    expect(sample.schemaVersion).toBe(1);
    expect(sample.meta.currency).toBe('IDR');

    const fullLiquid = sample.accounts.filter((a) => a.tier === 'full_liquid');
    expect(fullLiquid.length).toBeGreaterThan(3);

    const maturingNonLiquid = sample.accounts.filter(
      (a) => a.tier === 'non_liquid' && Boolean(a.maturityDate),
    );
    expect(maturingNonLiquid.length).toBeGreaterThan(0);
    expect(sample.snapshots.length).toBeGreaterThan(20);
    expect(sample.selfDebtItems.length).toBeGreaterThanOrEqual(5);
  });
});
