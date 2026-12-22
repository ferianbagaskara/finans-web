const integerFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

/**
 * Formats a non-negative integer IDR amount with en-US comma separators
 * for controlled text inputs (e.g. `1500000` -> `"1,500,000"`).
 */
export function formatIdrInput(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '';
  }
  const normalized = Math.max(0, Math.round(value));
  return integerFormatter.format(normalized);
}

/**
 * Parses a raw IDR input string by stripping non-digit characters.
 * Returns `null` when no digits are present, otherwise a non-negative integer.
 */
export function parseIdrInput(raw: string): number | null {
  const digits = raw.replace(/\D+/g, '');
  if (digits.length === 0) {
    return null;
  }
  const parsed = Number(digits);
  if (!Number.isFinite(parsed)) {
    return Number.MAX_SAFE_INTEGER;
  }
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.trunc(parsed)));
}

/**
 * Formats an arbitrary live input string into comma-separated digits
 * (e.g. `"1500000"` -> `"1,500,000"`, `""` -> `""`).
 */
export function formatLiveIdrString(raw: string): string {
  const parsed = parseIdrInput(raw);
  if (parsed === null) {
    return '';
  }
  return integerFormatter.format(parsed);
}
