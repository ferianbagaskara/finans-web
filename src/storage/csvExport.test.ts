import { describe, expect, it } from 'vitest';
import type { FinerraData } from '../engine/types';
import {
  buildSelfDebtCsv,
  buildSnapshotsCsv,
  downloadFinerraJsonBackup,
  downloadSelfDebtCsv,
  downloadSnapshotsCsv,
  encodeCsv,
  escapeCsvCell,
} from './csvExport';

describe('csvExport', () => {
  it('escapes RFC 4180 CSV cells containing commas, quotes, and newlines', () => {
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
    expect(escapeCsvCell(125000)).toBe('125000');
    expect(escapeCsvCell('BCA Tahapan')).toBe('BCA Tahapan');
    expect(escapeCsvCell('Bank, Main')).toBe('"Bank, Main"');
    expect(escapeCsvCell('MacBook Pro 14"')).toBe('"MacBook Pro 14"""');
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');

    const encoded = encodeCsv(['a', 'b'], [['x,1', 'y"2']]);
    expect(encoded).toBe('a,b\r\n"x,1","y""2"\r\n');
  });

  it('builds deterministic Snapshots CSV with escaped values and sorted rows', () => {
    const data: FinerraData = {
      schemaVersion: 1,
      meta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z', currency: 'IDR' },
      accounts: [
        {
          id: 'acc-b',
          name: 'Deposito "Promo", 6M',
          tier: 'non_liquid',
          category: 'Time Deposit',
          maturityDate: '2027-01-10',
        },
        {
          id: 'acc-a',
          name: 'BCA Main',
          tier: 'full_liquid',
        },
      ],
      snapshots: [
        {
          id: 's-2',
          accountId: 'acc-b',
          date: '2026-12-22',
          balance: 50_000_000,
          note: 'Rollover\ncheck',
        },
        {
          id: 's-1',
          accountId: 'acc-a',
          date: '2026-12-20',
          balance: 15_000_000,
        },
      ],
      selfDebtItems: [],
    };

    const csv = buildSnapshotsCsv(data);
    const lines = csv.trimEnd().split('\r\n');
    expect(lines[0]).toBe(
      'snapshot_id,date,account_id,account_name,tier,category,maturity_date,currency,balance,note',
    );
    expect(lines[1]).toBe('s-1,2026-12-20,acc-a,BCA Main,full_liquid,,,IDR,15000000.00,');
    expect(csv).toContain(
      's-2,2026-12-22,acc-b,"Deposito ""Promo"", 6M",non_liquid,Time Deposit,2027-01-10,IDR,50000000.00,"Rollover\ncheck"',
    );
  });

  it('builds Self-Debt CSV with active, paid_off bonus days, and closed_early realized cost', () => {
    const data: FinerraData = {
      schemaVersion: 1,
      meta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z', currency: 'IDR' },
      accounts: [],
      snapshots: [],
      selfDebtItems: [
        {
          id: 'sd-active',
          name: 'Laptop 14"',
          category: 'Work',
          purchasePrice: 10_000_000,
          boughtDate: '2026-11-22',
          refreshDate: '2027-03-02', // 100 days
        },
        {
          id: 'sd-paid',
          name: 'Earbuds',
          purchasePrice: 3_000_000,
          boughtDate: '2026-10-01',
          refreshDate: '2026-12-12',
        },
        {
          id: 'sd-closed',
          name: 'Monitor, Broken',
          purchasePrice: 5_000_000,
          boughtDate: '2026-11-01',
          refreshDate: '2027-05-01',
          closedEarlyDate: '2026-11-11', // 10 days
          resalePrice: 2_000_000,
          note: 'Sold locally',
        },
      ],
    };

    const csv = buildSelfDebtCsv(data, '2026-12-22');
    expect(csv.toLowerCase()).not.toContain('amortiz');

    const lines = csv.split('\r\n').filter(Boolean);
    expect(lines[0]).toBe(
      'item_id,name,category,status,bought_date,refresh_date,currency,purchase_price,remaining,monthly_burn,daily_burn,paid_off_percent,remaining_months,bonus_days,closed_early_date,resale_price,realized_daily_cost,note',
    );
    // sd-paid (2026-10-01): 10 bonus days as of 2026-12-22
    expect(lines[1]).toContain(',paid_off,2026-10-01,2026-12-12,IDR,3000000.00,0.00,');
    expect(lines[1]).toContain(',100.00,0 mo,10,,,,');
    // sd-closed (2026-11-01): realized daily cost = (5M - 2M) / 10 = 300000
    expect(lines[2]).toContain(
      'sd-closed,"Monitor, Broken",,closed_early,2026-11-01,2027-05-01,IDR,5000000.00,0.00,',
    );
    expect(lines[2]).toContain(',2026-11-11,2000000.00,300000,Sold locally');
    // sd-active (2026-11-22): 30 elapsed / 100 total = 30.00%, 70 days left -> 2.3 mo left
    expect(lines[3]).toContain(
      'sd-active,"Laptop 14""",Work,active,2026-11-22,2027-03-02,IDR,10000000.00,7000000.00,3000000.00,100000.00,30.00,2.3 mo left,0,,,,',
    );
  });

  it('creates proper Blob downloads for JSON backup, Snapshots CSV, and Self-Debt CSV', async () => {
    const fixture: FinerraData = {
      schemaVersion: 1,
      meta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z', currency: 'IDR' },
      accounts: [{ id: 'acc-1', name: 'BCA Main', tier: 'full_liquid' }],
      snapshots: [{ id: 's-1', accountId: 'acc-1', date: '2026-12-22', balance: 10_000_000 }],
      selfDebtItems: [
        {
          id: 'sd-1',
          name: 'Laptop',
          purchasePrice: 12_000_000,
          boughtDate: '2026-06-01',
          refreshDate: '2027-06-01',
        },
      ],
    };
    const calls: Array<{ filename: string; type: string; size: number }> = [];
    const trigger = (blob: Blob, filename: string) => {
      calls.push({ filename, type: blob.type, size: blob.size });
    };

    const jsonRes = downloadFinerraJsonBackup(fixture, {
      asOfDate: '2026-12-22',
      downloadTrigger: trigger,
    });
    const snapRes = downloadSnapshotsCsv(fixture, {
      asOfDate: '2026-12-22',
      downloadTrigger: trigger,
    });
    const debtRes = downloadSelfDebtCsv(fixture, {
      asOfDate: '2026-12-22',
      downloadTrigger: trigger,
    });

    expect(jsonRes.filename).toBe('finance-data-2026-12-22.json');
    expect(snapRes.filename).toBe('finerra-snapshots-2026-12-22.csv');
    expect(debtRes.filename).toBe('finerra-self-debt-2026-12-22.csv');
    expect(calls).toHaveLength(3);
    expect(calls[0]?.type).toContain('application/json');
    expect(calls[1]?.type).toContain('text/csv');
    expect(calls[2]?.type).toContain('text/csv');
    expect(calls.every((c) => c.size > 0)).toBe(true);
  });

  it('neutralizes CSV formula injection prefixes across escapeCsvCell and exports', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeCsvCell('-2+3')).toBe("'-2+3");
    expect(escapeCsvCell('@SUM(1+1)')).toBe("'@SUM(1+1)");
    expect(escapeCsvCell('\t=1+1')).toBe("'\t=1+1");
    expect(escapeCsvCell('\r=1+1')).toBe('"\'\r=1+1"');
    expect(escapeCsvCell('  =1+1')).toBe("'  =1+1");
    expect(escapeCsvCell(-500)).toBe('-500');

    const data: FinerraData = {
      schemaVersion: 1,
      meta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z', currency: 'IDR' },
      accounts: [{ id: 'acc-1', name: '=HYPERLINK("https://evil.example")', tier: 'full_liquid' }],
      snapshots: [
        {
          id: 's-1',
          accountId: 'acc-1',
          date: '2026-12-22',
          balance: 1000,
          note: '@mention',
        },
        {
          id: 's-2',
          accountId: 'acc-1',
          date: '2026-12-23',
          balance: 1200,
          notes: { 'acc-1': '=CMD("calc")' },
        },
      ],
      selfDebtItems: [
        {
          id: 'sd-1',
          name: '+Laptop',
          purchasePrice: 10_000_000,
          boughtDate: '2026-06-01',
          refreshDate: '2027-06-01',
          note: '-rebate',
        },
      ],
    };

    const snapCsv = buildSnapshotsCsv(data);
    expect(snapCsv).toContain('"\'=HYPERLINK(""https://evil.example"")"');
    expect(snapCsv).toContain(",'@mention");
    expect(snapCsv).toContain(',"\'=CMD(""calc"")"');

    const debtCsv = buildSelfDebtCsv(data, '2026-12-22');
    expect(debtCsv).toContain(",'+Laptop,");
    expect(debtCsv).toContain(",'-rebate");
  });

  it('exports non-IDR currency code with 2-decimal precision', () => {
    const usdData: FinerraData = {
      schemaVersion: 1,
      meta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z', currency: 'USD' },
      accounts: [{ id: 'acc-1', name: 'Checking', tier: 'full_liquid' }],
      snapshots: [{ id: 's-1', accountId: 'acc-1', date: '2026-12-22', balance: 1250.5 }],
      selfDebtItems: [],
    };
    const snapCsv = buildSnapshotsCsv(usdData);
    expect(snapCsv).toContain('s-1,2026-12-22,acc-1,Checking,full_liquid,,,USD,1250.50,');
  });
});
