export const SUPPORTED_CURRENCIES = [
  'IDR',
  'USD',
  'SGD',
  'EUR',
  'MYR',
  'GBP',
  'AUD',
  'JPY',
] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const DEFAULT_CURRENCY: CurrencyCode = 'IDR';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  spaceAfterSymbol: boolean;
}

export const CURRENCY_REGISTRY: Record<CurrencyCode, CurrencyMeta> = {
  IDR: { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', spaceAfterSymbol: true },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', spaceAfterSymbol: false },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', spaceAfterSymbol: false },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', spaceAfterSymbol: false },
  MYR: { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', spaceAfterSymbol: true },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', spaceAfterSymbol: false },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', spaceAfterSymbol: false },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', spaceAfterSymbol: false },
};

export const CURRENCY_LIST: readonly CurrencyMeta[] = SUPPORTED_CURRENCIES.map(
  (code) => CURRENCY_REGISTRY[code],
);

const SUPPORTED_SET: ReadonlySet<string> = new Set(SUPPORTED_CURRENCIES);

export function isSupportedCurrency(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && SUPPORTED_SET.has(value);
}

export function resolveCurrency(code?: CurrencyCode | null): CurrencyCode {
  return code && isSupportedCurrency(code) ? code : DEFAULT_CURRENCY;
}

export function getCurrencyMeta(code?: CurrencyCode | null): CurrencyMeta {
  return CURRENCY_REGISTRY[resolveCurrency(code)];
}

export function getCurrencySymbol(code?: CurrencyCode | null): string {
  return getCurrencyMeta(code).symbol;
}

export function getCurrencyPrefix(code?: CurrencyCode | null): string {
  const meta = getCurrencyMeta(code);
  return `${meta.symbol}${meta.spaceAfterSymbol ? ' ' : ''}`;
}

export function roundTo2(value: number): number {
  const r = Math.round(value * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}
