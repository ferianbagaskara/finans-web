import { describe, expect, it } from 'vitest';
import {
  formatCompactIDR,
  formatIDR,
  formatPercent,
  formatShortDate,
  formatSignedCompactIDR,
  formatSignedIDR,
  formatSignedPercent,
  formatYearMonthLong,
  formatYearMonthShort,
} from './format';

describe('format utilities (en-US locked)', () => {
  it('formats full IDR amounts with comma grouping and rounded integers', () => {
    expect(formatIDR(0)).toBe('Rp 0');
    expect(formatIDR(32_500_000)).toBe('Rp 32,500,000');
    expect(formatIDR(-1_250_000.4)).toBe('-Rp 1,250,000');
    expect(formatSignedIDR(500_000)).toBe('+Rp 500,000');
    expect(formatSignedIDR(-500_000)).toBe('-Rp 500,000');
    expect(formatSignedIDR(0)).toBe('Rp 0');
  });

  it('formats compact IDR amounts with K/M/B suffixes', () => {
    expect(formatCompactIDR(50_000)).toBe('Rp 50K');
    expect(formatCompactIDR(32_300_000)).toBe('Rp 32.3M');
    expect(formatCompactIDR(248_500_000)).toBe('Rp 248.5M');
    expect(formatCompactIDR(1_250_000_000)).toBe('Rp 1.25B');
    expect(formatCompactIDR(2_000_000_000)).toBe('Rp 2B');
    expect(formatCompactIDR(5_000_000)).toBe('Rp 5M');
    expect(formatCompactIDR(-3_500_000)).toBe('-Rp 3.5M');
    expect(formatSignedCompactIDR(1_500_000)).toBe('+Rp 1.5M');
  });

  it('formats percentages and signed percentages cleanly', () => {
    expect(formatPercent(19.94)).toBe('19.9%');
    expect(formatSignedPercent(12.4)).toBe('+12.4%');
    expect(formatSignedPercent(-3.2)).toBe('-3.2%');
    expect(formatSignedPercent(-0.01, 1)).toBe('0.0%');
  });

  it('formats ISO dates and YearMonth values without timezone shifts', () => {
    expect(formatShortDate(null)).toBe('—');
    expect(formatShortDate('2026-01-01')).toBe('Jan 1, 2026');
    expect(formatShortDate('2026-12-22')).toBe('Dec 22, 2026');
    expect(formatShortDate('2028-02-29')).toBe('Feb 29, 2028');
    expect(formatYearMonthShort('2026-12')).toBe('Dec 26');
    expect(formatYearMonthLong('2026-01')).toBe('Jan 2026');
  });
});
