import { describe, expect, it } from 'vitest';
import { SUPPORTED_CURRENCIES } from './currency';
import {
  createEmptyFinanceData,
  MAX_FINERRA_AMOUNT,
  MAX_FINERRA_FILE_BYTES,
  parseFinerraData,
  parseUntrustedFinerraJson,
  safeParseFinerraData,
} from './schema';

describe('schema', () => {
  it('validates schemaVersion 1 and preserves unknown fields gracefully', () => {
    const raw = {
      schemaVersion: 1,
      extraRootFlag: 'keep-me',
      meta: {
        revision: 4,
        updatedAt: '2026-12-22T10:00:00.000Z',
        currency: 'IDR',
        customClient: 'finerra-cli',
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

    const parsed = parseFinerraData(raw);
    expect(parsed.extraRootFlag).toBe('keep-me');
    expect(parsed.meta.customClient).toBe('finerra-cli');
    expect(parsed.accounts[0]?.bankCode).toBe('014');
    expect(parsed.snapshots[0]?.source).toBe('manual');
    expect(parsed.selfDebtItems[0]?.serialNumber).toBe('ABC-123');
  });

  it('rejects invalid schemaVersion, invalid dates, and broken self-debt date order', () => {
    const base = createEmptyFinanceData('2026-12-22T09:00:00.000Z');

    expect(
      safeParseFinerraData({ ...base, schemaVersion: 2 }).success,
    ).toBe(false);

    expect(
      safeParseFinerraData({
        ...base,
        snapshots: [
          { id: 'bad', accountId: 'acc-bca', date: '2026-02-29', balance: 100 },
        ],
      }).success,
    ).toBe(false);

    expect(
      safeParseFinerraData({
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
      safeParseFinerraData({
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

  it('creates a clean empty schemaVersion 1 finance-data payload', () => {
    const empty = createEmptyFinanceData('2026-12-22T09:00:00.000Z');
    expect(empty).toEqual({
      schemaVersion: 1,
      meta: {
        revision: 1,
        updatedAt: '2026-12-22T09:00:00.000Z',
        currency: 'IDR',
      },
      accounts: [],
      snapshots: [],
      selfDebtItems: [],
    });
    expect(safeParseFinerraData(empty).success).toBe(true);
  });

  it('defaults omitted meta.currency to IDR for backward compatibility and validates all 8 currencies', () => {
    const legacy = {
      schemaVersion: 1,
      meta: {
        revision: 2,
        updatedAt: '2026-12-22T09:00:00.000Z',
      },
      accounts: [],
      snapshots: [],
      selfDebtItems: [],
    };
    const parsedLegacy = parseFinerraData(legacy);
    expect(parsedLegacy.meta.currency).toBe('IDR');

    for (const code of SUPPORTED_CURRENCIES) {
      const data = createEmptyFinanceData('2026-12-22T09:00:00.000Z', code);
      expect(data.meta.currency).toBe(code);
      expect(safeParseFinerraData(data).success).toBe(true);
    }

    expect(
      safeParseFinerraData({
        ...legacy,
        meta: { ...legacy.meta, currency: 'BTC' },
      }).success,
    ).toBe(false);
  });

  it('rejects oversized JSON payloads over 10 MB', () => {
    const oversized = ' '.repeat(MAX_FINERRA_FILE_BYTES + 1);
    expect(() => parseUntrustedFinerraJson(oversized, 'huge.json')).toThrow(
      /too large/i,
    );
  });

  it('strips prototype-pollution keys while preserving legitimate unknown fields', () => {
    const rawJson = JSON.stringify({
      schemaVersion: 1,
      extraKeep: 'safe',
      meta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z', currency: 'IDR' },
      accounts: [{ id: 'acc-1', name: 'BCA', tier: 'full_liquid', customTag: 'ok' }],
      snapshots: [],
      selfDebtItems: [],
    }).replace(
      '"extraKeep":"safe"',
      '"extraKeep":"safe","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"prototype":{"polluted":true}',
    );

    const parsed = parseUntrustedFinerraJson(rawJson, 'untrusted.json');
    expect(parsed.extraKeep).toBe('safe');
    expect(parsed.accounts[0]?.customTag).toBe('ok');
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(parsed, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(parsed, 'prototype')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('rejects balances and prices exceeding MAX_FINERRA_AMOUNT or non-finite values', () => {
    const base = createEmptyFinanceData('2026-12-22T09:00:00.000Z');
    expect(
      safeParseFinerraData({
        ...base,
        snapshots: [
          {
            id: 's-huge',
            accountId: 'acc-1',
            date: '2026-12-22',
            balance: MAX_FINERRA_AMOUNT + 1,
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      safeParseFinerraData({
        ...base,
        snapshots: [
          {
            id: 's-neg',
            accountId: 'acc-1',
            date: '2026-12-22',
            balance: -10,
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      safeParseFinerraData({
        ...base,
        selfDebtItems: [
          {
            id: 'sd-huge',
            name: 'Too Big',
            purchasePrice: MAX_FINERRA_AMOUNT + 1,
            boughtDate: '2026-01-01',
            refreshDate: '2027-01-01',
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      safeParseFinerraData({
        ...base,
        selfDebtItems: [
          {
            id: 'sd-inf',
            name: 'Infinite',
            purchasePrice: Number.POSITIVE_INFINITY,
            boughtDate: '2026-01-01',
            refreshDate: '2027-01-01',
          },
        ],
      }).success,
    ).toBe(false);
  });
});
