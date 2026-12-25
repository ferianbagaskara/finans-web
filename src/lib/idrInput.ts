import { roundTo2 } from '../engine/currency';
import { MAX_FINERRA_AMOUNT } from '../engine/schema';
import type { Language } from '../i18n';

const INTEGER_FORMATTERS: Record<Language, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }),
  id: new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }),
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

/**
 * Formats a non-negative amount with locale-matched thousand separators and
 * up to 2 decimal places (`1500000` -> `"1,500,000"`, `1250.5` -> `"1,250.50"`,
 * `0` -> `"0"`).
 */
export function formatAmountInput(
  value: number | null | undefined,
  lang: Language = 'en',
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '';
  }
  const normalized = Math.max(0, roundTo2(value));
  const hasFraction = Math.abs(normalized - Math.trunc(normalized)) > 0;
  return hasFraction
    ? DECIMAL_FORMATTERS[lang].format(normalized)
    : INTEGER_FORMATTERS[lang].format(normalized);
}

/**
 * Parses a raw amount input string according to the active locale's thousand
 * and decimal separators (`.` decimal / `,` thousand for `en`; `,` decimal /
 * `.` thousand for `id`). Returns `null` when no digits are present, otherwise
 * a non-negative number rounded to 2 decimal places and clamped to
 * `MAX_FINERRA_AMOUNT`.
 */
export function parseAmountInput(raw: string, lang: Language = 'en'): number | null {
  const cleaned = raw.replace(/[^0-9.,]/g, '');
  if (!/\d/.test(cleaned)) {
    return null;
  }

  const decimalSep = lang === 'id' ? ',' : '.';
  let numeric: number;

  if (cleaned.includes(decimalSep)) {
    const decIndex = cleaned.lastIndexOf(decimalSep);
    const intDigits = cleaned.slice(0, decIndex).replace(/\D+/g, '');
    const fracDigits = cleaned.slice(decIndex + 1).replace(/\D+/g, '');
    numeric = roundTo2(Number(`${intDigits || '0'}.${fracDigits}`));
  } else {
    const digits = cleaned.replace(/\D+/g, '');
    if (digits.length === 0) return null;
    numeric = Math.trunc(Number(digits));
  }

  if (!Number.isFinite(numeric)) {
    return MAX_FINERRA_AMOUNT;
  }
  return Math.min(MAX_FINERRA_AMOUNT, Math.max(0, numeric));
}

/**
 * Formats an arbitrary live input string into locale-matched grouped digits
 * while preserving in-progress decimal typing (up to 2 fractional digits).
 * Examples:
 * - `en`: `"1500000"` -> `"1,500,000"`, `"1250."` -> `"1,250."`, `"1250.559"` -> `"1,250.55"`
 * - `id`: `"1500000"` -> `"1.500.000"`, `"1250,"` -> `"1.250,"`, `"1250,559"` -> `"1.250,55"`
 */
export function formatLiveAmountString(raw: string, lang: Language = 'en'): string {
  const cleaned = raw.replace(/[^0-9.,]/g, '');
  if (!cleaned) {
    return '';
  }

  const decimalSep = lang === 'id' ? ',' : '.';

  if (cleaned.includes(decimalSep)) {
    const firstDecIdx = cleaned.indexOf(decimalSep);
    const rawIntDigits = cleaned.slice(0, firstDecIdx).replace(/\D+/g, '');
    const rawFracDigits = cleaned
      .slice(firstDecIdx + 1)
      .replace(/\D+/g, '')
      .slice(0, 2);

    const formattedInt = rawIntDigits
      ? INTEGER_FORMATTERS[lang].format(
          Math.min(MAX_FINERRA_AMOUNT, Math.trunc(Number(rawIntDigits))),
        )
      : '0';
    return `${formattedInt}${decimalSep}${rawFracDigits}`;
  }

  const digits = cleaned.replace(/\D+/g, '');
  if (digits.length === 0) {
    return '';
  }
  const numeric = Math.min(MAX_FINERRA_AMOUNT, Math.trunc(Number(digits)));
  return INTEGER_FORMATTERS[lang].format(numeric);
}

// Backwards-compatible aliases
export const formatIdrInput = formatAmountInput;
export const parseIdrInput = parseAmountInput;
export const formatLiveIdrString = formatLiveAmountString;
