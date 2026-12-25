import { resolveCurrency } from '../engine/currency';
import { todayISODate } from '../engine/dates';
import { evaluateSelfDebtItem } from '../engine/selfDebt';
import type { FinerraData, ISODate } from '../engine/types';
import { getSnapshotNote } from '../engine/wealth';
import { serializeFinerraData } from './fileSystem';

export type CsvCellValue = string | number | boolean | null | undefined;
export type BlobDownloadTrigger = (blob: Blob, filename: string) => void;

const SNAPSHOT_CSV_HEADERS = [
  'snapshot_id',
  'date',
  'account_id',
  'account_name',
  'tier',
  'category',
  'maturity_date',
  'currency',
  'balance',
  'note',
] as const;

const SELF_DEBT_CSV_HEADERS = [
  'item_id',
  'name',
  'category',
  'status',
  'bought_date',
  'refresh_date',
  'currency',
  'purchase_price',
  'remaining',
  'monthly_burn',
  'daily_burn',
  'paid_off_percent',
  'remaining_months',
  'bonus_days',
  'closed_early_date',
  'resale_price',
  'realized_daily_cost',
  'note',
] as const;

const FORMULA_PREFIX_RE = /^(?:[=+\-@\t\r]|\s+[=+\-@])/;

/**
 * Escapes a single cell value according to RFC 4180 rules and neutralizes
 * spreadsheet formula injection for string values starting with =, +, -, @,
 * tab, or carriage return (including after leading whitespace).
 */
export function escapeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return '';
  }
  let str = String(value);
  if (typeof value === 'string' && FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Encodes headers and rows into an RFC 4180 CSV string using CRLF delimiters.
 */
export function encodeCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<CsvCellValue>>,
): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return `${[headerLine, ...dataLines].join('\r\n')}\r\n`;
}

/**
 * Builds a deterministic Snapshots CSV sorted by date asc, account name asc, snapshot id asc.
 */
export function buildSnapshotsCsv(data: FinerraData): string {
  const currency = resolveCurrency(data.meta.currency);
  const accountById = new Map(data.accounts.map((acc) => [acc.id, acc]));

  const sortedSnapshots = data.snapshots.slice().sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const nameA = accountById.get(a.accountId)?.name ?? '';
    const nameB = accountById.get(b.accountId)?.name ?? '';
    const nameDiff = nameA.localeCompare(nameB);
    if (nameDiff !== 0) return nameDiff;
    return a.id.localeCompare(b.id);
  });

  const rows: CsvCellValue[][] = sortedSnapshots.map((snap) => {
    const account = accountById.get(snap.accountId);
    return [
      snap.id,
      snap.date,
      snap.accountId,
      account?.name ?? '',
      account?.tier ?? '',
      account?.category ?? '',
      account?.maturityDate ?? '',
      currency,
      snap.balance.toFixed(2),
      getSnapshotNote(snap) ?? '',
    ];
  });

  return encodeCsv(SNAPSHOT_CSV_HEADERS, rows);
}

/**
 * Builds a deterministic Self-Debt CSV evaluated as of `asOfDate`,
 * sorted by boughtDate asc, name asc, id asc.
 */
export function buildSelfDebtCsv(
  data: FinerraData,
  asOfDate: ISODate = todayISODate(),
): string {
  const currency = resolveCurrency(data.meta.currency);
  const sortedItems = data.selfDebtItems.slice().sort((a, b) => {
    if (a.boughtDate !== b.boughtDate) {
      return a.boughtDate.localeCompare(b.boughtDate);
    }
    const nameDiff = a.name.localeCompare(b.name);
    if (nameDiff !== 0) return nameDiff;
    return a.id.localeCompare(b.id);
  });

  const rows: CsvCellValue[][] = sortedItems.map((item) => {
    const view = evaluateSelfDebtItem(item, asOfDate);
    return [
      item.id,
      item.name,
      item.category ?? '',
      view.status,
      item.boughtDate,
      item.refreshDate,
      currency,
      item.purchasePrice.toFixed(2),
      view.remainingAmount.toFixed(2),
      view.monthlyBurn.toFixed(2),
      view.dailyBurn.toFixed(2),
      view.paidOffPercent.toFixed(2),
      view.remainingMonthsLabel,
      view.bonusDays,
      item.closedEarlyDate ?? '',
      item.resalePrice !== undefined ? item.resalePrice.toFixed(2) : '',
      view.realizedDailyCostRounded !== null
        ? Number(view.realizedDailyCostRounded.toFixed(2))
        : '',
      item.note ?? '',
    ];
  });

  return encodeCsv(SELF_DEBT_CSV_HEADERS, rows);
}

function buildFinerraJsonBackup(data: FinerraData): string {
  return serializeFinerraData(data);
}

/**
 * Triggers a pure client-side file download via an ephemeral Blob URL.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Browser download APIs are unavailable in this environment.');
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

export function downloadFinerraJsonBackup(
  data: FinerraData,
  options?: {
    filename?: string;
    asOfDate?: ISODate;
    downloadTrigger?: BlobDownloadTrigger;
  },
): { blob: Blob; filename: string; content: string } {
  const dateStamp = options?.asOfDate ?? todayISODate();
  const filename = options?.filename ?? `finance-data-${dateStamp}.json`;
  const content = buildFinerraJsonBackup(data);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const trigger = options?.downloadTrigger ?? triggerBlobDownload;
  trigger(blob, filename);
  return { blob, filename, content };
}

export function downloadSnapshotsCsv(
  data: FinerraData,
  options?: {
    filename?: string;
    asOfDate?: ISODate;
    downloadTrigger?: BlobDownloadTrigger;
  },
): { blob: Blob; filename: string; content: string } {
  const dateStamp = options?.asOfDate ?? todayISODate();
  const filename = options?.filename ?? `finerra-snapshots-${dateStamp}.csv`;
  const content = buildSnapshotsCsv(data);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const trigger = options?.downloadTrigger ?? triggerBlobDownload;
  trigger(blob, filename);
  return { blob, filename, content };
}

export function downloadSelfDebtCsv(
  data: FinerraData,
  options?: {
    filename?: string;
    asOfDate?: ISODate;
    downloadTrigger?: BlobDownloadTrigger;
  },
): { blob: Blob; filename: string; content: string } {
  const dateStamp = options?.asOfDate ?? todayISODate();
  const filename = options?.filename ?? `finerra-self-debt-${dateStamp}.csv`;
  const content = buildSelfDebtCsv(data, dateStamp);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const trigger = options?.downloadTrigger ?? triggerBlobDownload;
  trigger(blob, filename);
  return { blob, filename, content };
}
