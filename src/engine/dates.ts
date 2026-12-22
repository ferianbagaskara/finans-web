import type { ISODate, YearMonth } from './types';

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_MONTH_RE = /^(\d{4})-(\d{2})$/;

export interface CalendarDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export interface YearMonthParts {
  year: number;
  month: number; // 1..12
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid month: ${month}`);
  }
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function isValidISODate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  const maxDay = daysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function parseISODate(date: ISODate): CalendarDateParts {
  if (!isValidISODate(date)) {
    throw new RangeError(`Invalid ISO calendar date: "${date}"`);
  }
  const match = ISO_DATE_RE.exec(date)!;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function formatISODate(year: number, month: number, day: number): ISODate {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  const formatted = `${y}-${m}-${d}`;
  if (!isValidISODate(formatted)) {
    throw new RangeError(`Invalid calendar date components: ${year}-${month}-${day}`);
  }
  return formatted;
}

export function todayISODate(now: Date = new Date()): ISODate {
  return formatISODate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function isValidYearMonth(value: string): boolean {
  const match = YEAR_MONTH_RE.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function parseYearMonth(ym: YearMonth): YearMonthParts {
  if (!isValidYearMonth(ym)) {
    throw new RangeError(`Invalid YearMonth: "${ym}"`);
  }
  const match = YEAR_MONTH_RE.exec(ym)!;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
  };
}

export function formatYearMonth(year: number, month: number): YearMonth {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid month: ${month}`);
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

export function toYearMonth(date: ISODate): YearMonth {
  const { year, month } = parseISODate(date);
  return formatYearMonth(year, month);
}

export function startOfMonth(ym: YearMonth): ISODate {
  const { year, month } = parseYearMonth(ym);
  return formatISODate(year, month, 1);
}

export function endOfMonth(ym: YearMonth): ISODate {
  const { year, month } = parseYearMonth(ym);
  return formatISODate(year, month, daysInMonth(year, month));
}

export function addMonthsToYearMonth(ym: YearMonth, deltaMonths: number): YearMonth {
  if (!Number.isInteger(deltaMonths)) {
    throw new RangeError(`deltaMonths must be an integer, got ${deltaMonths}`);
  }
  const { year, month } = parseYearMonth(ym);
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return formatYearMonth(nextYear, nextMonth);
}

/**
 * Adds an integer number of months to an ISODate, clamping to the last valid
 * calendar day of the target month (e.g. 2026-01-31 + 1m -> 2026-02-28,
 * 2028-01-31 + 1m -> 2028-02-29).
 */
export function addMonths(date: ISODate, deltaMonths: number): ISODate {
  if (!Number.isInteger(deltaMonths)) {
    throw new RangeError(`deltaMonths must be an integer, got ${deltaMonths}`);
  }
  const { year, month, day } = parseISODate(date);
  const targetYm = addMonthsToYearMonth(formatYearMonth(year, month), deltaMonths);
  const target = parseYearMonth(targetYm);
  const clampedDay = Math.min(day, daysInMonth(target.year, target.month));
  return formatISODate(target.year, target.month, clampedDay);
}

/**
 * Adds an integer number of calendar days using UTC midnight arithmetic
 * so DST transitions and local timezone offsets never cause off-by-one errors.
 */
export function addDays(date: ISODate, deltaDays: number): ISODate {
  if (!Number.isInteger(deltaDays)) {
    throw new RangeError(`deltaDays must be an integer, got ${deltaDays}`);
  }
  const { year, month, day } = parseISODate(date);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatISODate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

/**
 * Exact calendar day difference (to - from) using UTC midnight of explicit
 * integer components. Positive when `to` is after `from`.
 */
export function diffDays(from: ISODate, to: ISODate): number {
  const f = parseISODate(from);
  const t = parseISODate(to);
  const fromMs = Date.UTC(f.year, f.month - 1, f.day);
  const toMs = Date.UTC(t.year, t.month - 1, t.day);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

export function compareISODates(a: ISODate, b: ISODate): -1 | 0 | 1 {
  parseISODate(a);
  parseISODate(b);
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function listYearMonths(startYm: YearMonth, endYm: YearMonth): YearMonth[] {
  parseYearMonth(startYm);
  parseYearMonth(endYm);
  if (startYm > endYm) return [];
  const result: YearMonth[] = [];
  let current = startYm;
  while (current <= endYm) {
    result.push(current);
    current = addMonthsToYearMonth(current, 1);
  }
  return result;
}

/**
 * Returns the evaluation date for a calendar month: `today` if `ym` is the
 * current calendar month, otherwise the closed month-end date of `ym`.
 */
export function monthEvalDate(ym: YearMonth, today: ISODate): ISODate {
  const todayYm = toYearMonth(today);
  return ym === todayYm ? today : endOfMonth(ym);
}
