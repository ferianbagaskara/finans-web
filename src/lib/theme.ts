import type { LiquidityTier } from '../engine/types';

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'finerra-theme';

export interface ThemeStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

export interface ThemeDocumentLike {
  documentElement: {
    classList: {
      toggle: (token: string, force?: boolean) => boolean | void;
    };
  };
  querySelector?: (selectors: string) => { setAttribute: (name: string, value: string) => void } | null;
}

export interface ChartPalette {
  totalLine: string;
  gridStroke: string;
  cursorStroke: string;
  cursorBarFill: string;
  referenceStroke: string;
  tickFill: string;
  dotRingStroke: string;
  labelFill: string;
  tierLines: Record<LiquidityTier, string>;
  deltaUp: string;
  deltaDown: string;
  debtBurnLine: string;
  debtActiveBar: string;
}

const LIGHT_CHART_PALETTE: ChartPalette = {
  totalLine: '#1F2937',
  gridStroke: '#ECEEF2',
  cursorStroke: '#E6E8EC',
  cursorBarFill: '#F6F7F9',
  referenceStroke: '#E6E8EC',
  tickFill: '#6B7280',
  dotRingStroke: '#FFFFFF',
  labelFill: '#111111',
  tierLines: {
    full_liquid: '#0284C7',
    semi_liquid: '#059669',
    non_liquid: '#CA8A04',
  },
  deltaUp: '#059669',
  deltaDown: '#DC2626',
  debtBurnLine: '#8B5A2B',
  debtActiveBar: '#B08968',
};

const DARK_CHART_PALETTE: ChartPalette = {
  totalLine: '#F3F4F6',
  gridStroke: '#2A303C',
  cursorStroke: '#2A303C',
  cursorBarFill: '#1E222B',
  referenceStroke: '#2A303C',
  tickFill: '#9CA3AF',
  dotRingStroke: '#171A21',
  labelFill: '#F3F4F6',
  tierLines: {
    full_liquid: '#38BDF8',
    semi_liquid: '#34D399',
    non_liquid: '#FDE047',
  },
  deltaUp: '#34D399',
  deltaDown: '#F87171',
  debtBurnLine: '#D49A6A',
  debtActiveBar: '#C49A76',
};

function getDefaultStorage(): ThemeStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredTheme(
  storage?: Pick<ThemeStorageLike, 'getItem' | 'removeItem'> | null,
): Theme {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return 'light';
  try {
    const value = target.getItem(THEME_STORAGE_KEY);
    if (value === 'dark') return 'dark';
    if (value === 'light') return 'light';
    if (value === null) {
      return 'light';
    }
    try {
      target.removeItem?.(THEME_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors.
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function persistTheme(
  theme: Theme,
  storage?: Pick<ThemeStorageLike, 'setItem'> | null,
): void {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return;
  try {
    target.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function applyThemeToDocument(
  theme: Theme,
  doc?: ThemeDocumentLike | null,
): void {
  const target =
    doc === undefined ? (typeof document !== 'undefined' ? document : null) : doc;
  if (!target) return;
  target.documentElement.classList.toggle('dark', theme === 'dark');
  const meta = target.querySelector?.('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#0F1115' : '#1F2937');
  }
}

export function initTheme(): Theme {
  const theme = readStoredTheme();
  applyThemeToDocument(theme);
  return theme;
}

export function getChartPalette(theme: Theme): ChartPalette {
  return theme === 'dark' ? DARK_CHART_PALETTE : LIGHT_CHART_PALETTE;
}
