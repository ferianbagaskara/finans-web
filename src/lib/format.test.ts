import { describe, expect, it } from 'vitest';
import {
  formatCompactCurrency,
  formatCompactIDR,
  formatCurrency,
  formatDurationMonths,
  formatIDR,
  formatPercent,
  formatRemainingMonthsLabel,
  formatShortDate,
  formatSignedCompactCurrency,
  formatSignedCompactIDR,
  formatSignedCurrency,
  formatSignedIDR,
  formatSignedPercent,
  formatYearMonthLong,
  formatYearMonthShort,
  getTierMeta,
} from './format';

describe('format utilities (en-US & id-ID, multi-currency 2-decimal)', () => {
  it('formats full IDR amounts with 2 decimals and locale-matched grouping', () => {
    expect(formatIDR(0)).toBe('Rp 0.00');
    expect(formatIDR(32_500_000)).toBe('Rp 32,500,000.00');
    expect(formatIDR(-1_250_000.456)).toBe('-Rp 1,250,000.46');
    expect(formatSignedIDR(500_000)).toBe('+Rp 500,000.00');
    expect(formatSignedIDR(-500_000)).toBe('-Rp 500,000.00');
    expect(formatSignedIDR(0)).toBe('Rp 0.00');

    expect(formatIDR(32_500_000, 'id')).toBe('Rp 32.500.000,00');
    expect(formatIDR(-1_250_000.456, 'id')).toBe('-Rp 1.250.000,46');
    expect(formatSignedIDR(500_000, 'id')).toBe('+Rp 500.000,00');
  });

  it('formats all 8 supported currencies with 2 decimals across en-US and id-ID', () => {
    expect(formatCurrency(1250.5, 'USD', 'en')).toBe('$1,250.50');
    expect(formatCurrency(1250.5, 'USD', 'id')).toBe('$1.250,50');
    expect(formatCurrency(-42.1, 'USD', 'en')).toBe('-$42.10');
    expect(formatSignedCurrency(12.3, 'USD', 'en')).toBe('+$12.30');

    expect(formatCurrency(1000, 'SGD', 'en')).toBe('S$1,000.00');
    expect(formatCurrency(1000, 'EUR', 'id')).toBe('€1.000,00');
    expect(formatCurrency(1000, 'MYR', 'en')).toBe('RM 1,000.00');
    expect(formatCurrency(1000, 'GBP', 'en')).toBe('£1,000.00');
    expect(formatCurrency(1000, 'AUD', 'en')).toBe('A$1,000.00');
    expect(formatCurrency(1000, 'JPY', 'en')).toBe('¥1,000.00');

    expect(formatCompactCurrency(2_500, 'USD', 'en')).toBe('$2.5K');
    expect(formatCompactCurrency(12_500, 'USD', 'en')).toBe('$13K');
    expect(formatCompactCurrency(450.5, 'USD', 'id')).toBe('$450,5');
    expect(formatSignedCompactCurrency(2_500_000, 'EUR', 'id')).toBe('+€2,5jt');
  });

  it('formats compact IDR amounts with locale-matched suffixes and decimals', () => {
    expect(formatCompactIDR(50_000)).toBe('Rp 50K');
    expect(formatCompactIDR(32_300_000)).toBe('Rp 32.3M');
    expect(formatCompactIDR(248_500_000)).toBe('Rp 248.5M');
    expect(formatCompactIDR(1_250_000_000)).toBe('Rp 1.25B');
    expect(formatCompactIDR(2_000_000_000)).toBe('Rp 2B');
    expect(formatCompactIDR(5_000_000)).toBe('Rp 5M');
    expect(formatCompactIDR(-3_500_000)).toBe('-Rp 3.5M');
    expect(formatSignedCompactIDR(1_500_000)).toBe('+Rp 1.5M');

    expect(formatCompactIDR(50_000, 'id')).toBe('Rp 50rb');
    expect(formatCompactIDR(32_300_000, 'id')).toBe('Rp 32,3jt');
    expect(formatCompactIDR(1_250_000_000, 'id')).toBe('Rp 1,25M');
    expect(formatCompactIDR(5_000_000, 'id')).toBe('Rp 5jt');
    expect(formatSignedCompactIDR(1_500_000, 'id')).toBe('+Rp 1,5jt');
  });

  it('formats percentages and signed percentages cleanly', () => {
    expect(formatPercent(19.94)).toBe('19.9%');
    expect(formatSignedPercent(12.4)).toBe('+12.4%');
    expect(formatSignedPercent(-3.2)).toBe('-3.2%');
    expect(formatSignedPercent(-0.01, 1)).toBe('0.0%');

    expect(formatPercent(19.94, 1, 'id')).toBe('19,9%');
    expect(formatSignedPercent(12.4, 1, 'id')).toBe('+12,4%');
    expect(formatSignedPercent(-3.2, 1, 'id')).toBe('-3,2%');
    expect(formatSignedPercent(-0.01, 1, 'id')).toBe('0,0%');
  });

  it('formats ISO dates and YearMonth values without timezone shifts', () => {
    expect(formatShortDate(null)).toBe('—');
    expect(formatShortDate('2026-01-01')).toBe('Jan 1, 2026');
    expect(formatShortDate('2026-12-22')).toBe('Dec 22, 2026');
    expect(formatShortDate('2028-02-29')).toBe('Feb 29, 2028');
    expect(formatYearMonthShort('2026-12')).toBe('Dec 26');
    expect(formatYearMonthLong('2026-01')).toBe('Jan 2026');

    expect(formatShortDate('2026-12-24', 'id')).toBe('24 Des 2026');
    expect(formatShortDate('2026-05-10', 'id')).toBe('10 Mei 2026');
    expect(formatYearMonthShort('2026-08', 'id')).toBe('Agu 26');
    expect(formatYearMonthLong('2026-10', 'id')).toBe('Okt 2026');
  });

  it('formats remaining self-debt months and drops trailing .0 / ,0 on whole numbers', () => {
    expect(formatRemainingMonthsLabel(183, 'en')).toBe('6.1 mo left');
    expect(formatRemainingMonthsLabel(180, 'en')).toBe('6 mo left');
    expect(formatRemainingMonthsLabel(15, 'en')).toBe('< 1 mo left');
    expect(formatRemainingMonthsLabel(0, 'en')).toBe('0 mo');

    expect(formatRemainingMonthsLabel(183, 'id')).toBe('Sisa 6,1 bln');
    expect(formatRemainingMonthsLabel(180, 'id')).toBe('Sisa 6 bln');
    expect(formatRemainingMonthsLabel(15, 'id')).toBe('Sisa < 1 bln');
    expect(formatRemainingMonthsLabel(0, 'id')).toBe('0 bln');

    expect(formatDurationMonths(360, 'en')).toBe('12 mo');
    expect(formatDurationMonths(183, 'id')).toBe('6,1 bln');
  });

  it('preserves tier labels cleanly per language', () => {
    expect(getTierMeta('full_liquid', 'en').label).toBe('Full Liquid');
    expect(getTierMeta('full_liquid', 'id').label).toBe('Full-Liquid');
    expect(getTierMeta('semi_liquid', 'id').label).toBe('Semi-Liquid');
    expect(getTierMeta('non_liquid', 'id').label).toBe('Non-Liquid');
  });
});
