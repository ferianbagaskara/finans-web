import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  addMonthsToYearMonth,
  compareISODates,
  daysInMonth,
  diffDays,
  endOfMonth,
  isLeapYear,
  isValidISODate,
  listYearMonths,
  monthEvalDate,
  parseISODate,
  startOfMonth,
  todayISODate,
  toYearMonth,
} from './dates';

describe('dates', () => {
  it('detects leap years and days in month accurately', () => {
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);

    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('validates ISO calendar dates strictly', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2026-04-31')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('2026-1-5')).toBe(false);
    expect(() => parseISODate('2026-02-29')).toThrow(RangeError);
  });

  it('clamps end-of-month and leap-year dates in addMonths', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2028-03-31', -1)).toBe('2028-02-29');
    expect(addMonths('2026-05-31', 1)).toBe('2026-06-30');
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(addMonths('2028-02-29', -12)).toBe('2027-02-28');
  });

  it('computes exact integer-date diffs and addDays across DST and leap boundaries', () => {
    expect(diffDays('2026-03-01', '2026-03-31')).toBe(30);
    expect(diffDays('2026-03-31', '2026-03-01')).toBe(-30);
    expect(diffDays('2026-01-01', '2027-01-01')).toBe(365);
    expect(diffDays('2028-01-01', '2029-01-01')).toBe(366);
    expect(diffDays('2026-11-01', '2026-11-02')).toBe(1);

    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('formats local calendar date without UTC shift', () => {
    const localLateNight = new Date(2026, 11, 22, 23, 55, 0);
    expect(todayISODate(localLateNight)).toBe('2026-12-22');
  });

  it('handles YearMonth helpers and monthEvalDate', () => {
    expect(toYearMonth('2026-12-22')).toBe('2026-12');
    expect(startOfMonth('2028-02')).toBe('2028-02-01');
    expect(endOfMonth('2028-02')).toBe('2028-02-29');
    expect(addMonthsToYearMonth('2026-12', 1)).toBe('2027-01');
    expect(addMonthsToYearMonth('2026-01', -1)).toBe('2025-12');

    expect(listYearMonths('2026-10', '2027-01')).toEqual([
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
    ]);
    expect(listYearMonths('2027-01', '2026-12')).toEqual([]);

    expect(monthEvalDate('2026-12', '2026-12-22')).toBe('2026-12-22');
    expect(monthEvalDate('2026-11', '2026-12-22')).toBe('2026-11-30');
    expect(compareISODates('2026-01-01', '2026-01-02')).toBe(-1);
    expect(compareISODates('2026-01-02', '2026-01-02')).toBe(0);
    expect(compareISODates('2026-01-03', '2026-01-02')).toBe(1);
  });
});
