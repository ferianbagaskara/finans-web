import { parseISODate, parseYearMonth } from '../engine/dates';
import type { ISODate, LiquidityTier, YearMonth } from '../engine/types';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const integerFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

export interface TierMeta {
  key: LiquidityTier;
  label: string;
  shortLabel: string;
  fill: string;
  line: string;
  description: string;
}

export const TIER_META: Record<LiquidityTier, TierMeta> = {
  full_liquid: {
    key: 'full_liquid',
    label: 'Full Liquid',
    shortLabel: 'Full',
    fill: '#38BDF8',
    line: '#0284C7',
    description: 'Instant cash & checking',
  },
  semi_liquid: {
    key: 'semi_liquid',
    label: 'Semi-Liquid',
    shortLabel: 'Semi',
    fill: '#34D399',
    line: '#059669',
    description: 'Money market & flexible funds',
  },
  non_liquid: {
    key: 'non_liquid',
    label: 'Non-Liquid',
    shortLabel: 'Non-Liq',
    fill: '#FDE047',
    line: '#CA8A04',
    description: 'Time deposits & locked assets',
  },
};

function trimTrailingZero(value: string): string {
  return value.endsWith('.0') ? value.slice(0, -2) : value;
}

export function formatIDR(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const formatted = integerFormatter.format(abs);
  return rounded < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatSignedIDR(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded > 0) return `+${formatIDR(rounded)}`;
  return formatIDR(rounded);
}

export function formatCompactIDR(amount: number): string {
  const abs = Math.abs(amount);
  const prefix = amount < 0 ? '-Rp ' : 'Rp ';

  if (abs >= 1_000_000_000) {
    const val = abs / 1_000_000_000;
    const str = val >= 100 ? Math.round(val).toString() : val.toFixed(2).replace(/\.?0+$/, '');
    return `${prefix}${str}B`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    const str = trimTrailingZero(val.toFixed(1));
    return `${prefix}${str}M`;
  }
  if (abs >= 1_000) {
    const val = abs / 1_000;
    const str = trimTrailingZero(val.toFixed(val < 10 ? 1 : 0));
    return `${prefix}${str}K`;
  }
  return `${prefix}${integerFormatter.format(Math.round(abs))}`;
}

export function formatSignedCompactIDR(amount: number): string {
  if (amount > 0) return `+${formatCompactIDR(amount)}`;
  return formatCompactIDR(amount);
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatSignedPercent(value: number, decimals = 1): string {
  const rounded = Number(value.toFixed(decimals));
  if (rounded > 0) return `+${rounded.toFixed(decimals)}%`;
  if (rounded === 0) return `${(0).toFixed(decimals)}%`;
  return `${rounded.toFixed(decimals)}%`;
}

export function formatShortDate(iso: ISODate | null): string {
  if (!iso) return '—';
  const { year, month, day } = parseISODate(iso);
  return `${SHORT_MONTHS[month - 1]} ${day}, ${year}`;
}

export function formatYearMonthShort(ym: YearMonth): string {
  const { year, month } = parseYearMonth(ym);
  return `${SHORT_MONTHS[month - 1]} ${String(year).slice(-2)}`;
}

export function formatYearMonthLong(ym: YearMonth): string {
  const { year, month } = parseYearMonth(ym);
  return `${SHORT_MONTHS[month - 1]} ${year}`;
}

const lastOpenedFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatLastOpened(iso: string | null): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return lastOpenedFormatter.format(new Date(ms));
}
