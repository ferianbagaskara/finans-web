import {
  DEFAULT_CURRENCY,
  getCurrencyPrefix,
  roundTo2,
  type CurrencyCode,
} from '../engine/currency';
import { parseISODate, parseYearMonth } from '../engine/dates';
import type { ISODate, LiquidityTier, YearMonth } from '../engine/types';
import { getTranslations, type Language } from '../i18n';

const SHORT_MONTHS: Record<Language, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
};

const DECIMAL_FORMATTERS: Record<Language, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  id: new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
};

const COMPACT_SMALL_FORMATTERS: Record<Language, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }),
  id: new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }),
};

const LAST_OPENED_FORMATTERS: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }),
  id: new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }),
};

export interface TierMeta {
  key: LiquidityTier;
  label: string;
  shortLabel: string;
  fill: string;
  line: string;
  description: string;
}

const TIER_COLORS: Record<LiquidityTier, { fill: string; line: string }> = {
  full_liquid: { fill: '#38BDF8', line: '#0284C7' },
  semi_liquid: { fill: '#34D399', line: '#059669' },
  non_liquid: { fill: '#FDE047', line: '#CA8A04' },
};

export function getTierMeta(tier: LiquidityTier, lang: Language = 'en'): TierMeta {
  const t = getTranslations(lang).tiers[tier];
  const colors = TIER_COLORS[tier];
  return {
    key: tier,
    label: t.label,
    shortLabel: t.shortLabel,
    fill: colors.fill,
    line: colors.line,
    description: t.description,
  };
}

export const TIER_META: Record<LiquidityTier, TierMeta> = {
  full_liquid: getTierMeta('full_liquid', 'en'),
  semi_liquid: getTierMeta('semi_liquid', 'en'),
  non_liquid: getTierMeta('non_liquid', 'en'),
};

function trimTrailingZero(value: string): string {
  return value.endsWith('.0') ? value.slice(0, -2) : value;
}

function applyLocaleDecimal(value: string, lang: Language): string {
  return lang === 'id' ? value.replace('.', ',') : value;
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  lang: Language = 'en',
): string {
  const rounded = roundTo2(amount);
  const abs = Math.abs(rounded);
  const formatted = DECIMAL_FORMATTERS[lang].format(abs);
  const prefix = getCurrencyPrefix(currency);
  return rounded < 0 ? `-${prefix}${formatted}` : `${prefix}${formatted}`;
}

export function formatSignedCurrency(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  lang: Language = 'en',
): string {
  const rounded = roundTo2(amount);
  if (rounded > 0) return `+${formatCurrency(rounded, currency, lang)}`;
  return formatCurrency(rounded, currency, lang);
}

export function formatCompactCurrency(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  lang: Language = 'en',
): string {
  const abs = Math.abs(amount);
  const currencyPrefix = getCurrencyPrefix(currency);
  const prefix = amount < 0 ? `-${currencyPrefix}` : currencyPrefix;
  const suffixes =
    lang === 'id'
      ? { billion: 'M', million: 'jt', thousand: 'rb' }
      : { billion: 'B', million: 'M', thousand: 'K' };

  if (abs >= 1_000_000_000) {
    const val = abs / 1_000_000_000;
    const raw =
      val >= 100 ? Math.round(val).toString() : val.toFixed(2).replace(/\.?0+$/, '');
    return `${prefix}${applyLocaleDecimal(raw, lang)}${suffixes.billion}`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    const raw = trimTrailingZero(val.toFixed(1));
    return `${prefix}${applyLocaleDecimal(raw, lang)}${suffixes.million}`;
  }
  if (abs >= 1_000) {
    const val = abs / 1_000;
    const raw = trimTrailingZero(val.toFixed(val < 10 ? 1 : 0));
    return `${prefix}${applyLocaleDecimal(raw, lang)}${suffixes.thousand}`;
  }
  return `${prefix}${COMPACT_SMALL_FORMATTERS[lang].format(roundTo2(abs))}`;
}

export function formatSignedCompactCurrency(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  lang: Language = 'en',
): string {
  if (amount > 0) return `+${formatCompactCurrency(amount, currency, lang)}`;
  return formatCompactCurrency(amount, currency, lang);
}

export function formatIDR(amount: number, lang: Language = 'en'): string {
  return formatCurrency(amount, 'IDR', lang);
}

export function formatSignedIDR(amount: number, lang: Language = 'en'): string {
  return formatSignedCurrency(amount, 'IDR', lang);
}

export function formatCompactIDR(amount: number, lang: Language = 'en'): string {
  return formatCompactCurrency(amount, 'IDR', lang);
}

export function formatSignedCompactIDR(amount: number, lang: Language = 'en'): string {
  return formatSignedCompactCurrency(amount, 'IDR', lang);
}

export function formatPercent(
  value: number,
  decimals = 1,
  lang: Language = 'en',
): string {
  return `${applyLocaleDecimal(value.toFixed(decimals), lang)}%`;
}

export function formatSignedPercent(
  value: number,
  decimals = 1,
  lang: Language = 'en',
): string {
  const rounded = Number(value.toFixed(decimals));
  if (rounded > 0) {
    return `+${applyLocaleDecimal(rounded.toFixed(decimals), lang)}%`;
  }
  if (rounded === 0) {
    return `${applyLocaleDecimal((0).toFixed(decimals), lang)}%`;
  }
  return `${applyLocaleDecimal(rounded.toFixed(decimals), lang)}%`;
}

export function formatShortDate(iso: ISODate | null, lang: Language = 'en'): string {
  if (!iso) return '—';
  const { year, month, day } = parseISODate(iso);
  const monthLabel = SHORT_MONTHS[lang][month - 1];
  return lang === 'id' ? `${day} ${monthLabel} ${year}` : `${monthLabel} ${day}, ${year}`;
}

export function formatYearMonthShort(ym: YearMonth, lang: Language = 'en'): string {
  const { year, month } = parseYearMonth(ym);
  return `${SHORT_MONTHS[lang][month - 1]} ${String(year).slice(-2)}`;
}

export function formatYearMonthLong(ym: YearMonth, lang: Language = 'en'): string {
  const { year, month } = parseYearMonth(ym);
  return `${SHORT_MONTHS[lang][month - 1]} ${year}`;
}

export function formatLastOpened(
  iso: string | null,
  lang: Language = 'en',
): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return LAST_OPENED_FORMATTERS[lang].format(new Date(ms));
}

function formatMonthNumber(months: number, lang: Language): string {
  const rounded = Math.round(months * 10) / 10;
  const str = Number.isInteger(rounded)
    ? String(rounded)
    : trimTrailingZero(rounded.toFixed(1));
  return applyLocaleDecimal(str, lang);
}

/**
 * Formats remaining self-debt days as a concise month label:
 * - `en`: `"6.1 mo left"`, `"6 mo left"`, `"< 1 mo left"`, `"0 mo"`
 * - `id`: `"Sisa 6,1 bln"`, `"Sisa 6 bln"`, `"Sisa < 1 bln"`, `"0 bln"`
 */
export function formatRemainingMonthsLabel(
  remainingDays: number,
  lang: Language = 'en',
): string {
  if (remainingDays <= 0) return lang === 'id' ? '0 bln' : '0 mo';
  if (remainingDays < 30) return lang === 'id' ? 'Sisa < 1 bln' : '< 1 mo left';
  const num = formatMonthNumber(remainingDays / 30, lang);
  return lang === 'id' ? `Sisa ${num} bln` : `${num} mo left`;
}

/**
 * Formats a duration in days as a concise month value:
 * - `en`: `"12 mo"`, `"6.1 mo"`
 * - `id`: `"12 bln"`, `"6,1 bln"`
 */
export function formatDurationMonths(totalDays: number, lang: Language = 'en'): string {
  const num = formatMonthNumber(Math.max(0, totalDays) / 30, lang);
  return lang === 'id' ? `${num} bln` : `${num} mo`;
}
