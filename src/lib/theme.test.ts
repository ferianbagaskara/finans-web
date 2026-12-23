import { describe, expect, it } from 'vitest';
import {
  applyThemeToDocument,
  getChartPalette,
  persistTheme,
  readStoredTheme,
  THEME_STORAGE_KEY,
  type ThemeDocumentLike,
} from './theme';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    raw: map,
  };
}

function createMockDocument() {
  const classes = new Set<string>();
  const metaAttrs = new Map<string, string>();
  const doc: ThemeDocumentLike = {
    documentElement: {
      classList: {
        toggle: (token: string, force?: boolean) => {
          const shouldAdd = force ?? !classes.has(token);
          if (shouldAdd) {
            classes.add(token);
          } else {
            classes.delete(token);
          }
          return shouldAdd;
        },
      },
    },
    querySelector: (selector: string) => {
      if (selector !== 'meta[name="theme-color"]') return null;
      return {
        setAttribute: (name: string, value: string) => {
          metaAttrs.set(name, value);
        },
      };
    },
  };
  return { doc, classes, metaAttrs };
}

describe('theme helpers', () => {
  it('defaults to light when storage is missing, empty, or invalid', () => {
    expect(readStoredTheme(null)).toBe('light');

    const empty = createMemoryStorage();
    expect(readStoredTheme(empty)).toBe('light');

    empty.setItem(THEME_STORAGE_KEY, 'sepia');
    expect(readStoredTheme(empty)).toBe('light');
  });

  it('reads dark when persisted and ignores throwing storage', () => {
    const store = createMemoryStorage();
    persistTheme('dark', store);
    expect(store.raw.get(THEME_STORAGE_KEY)).toBe('dark');
    expect(readStoredTheme(store)).toBe('dark');

    persistTheme('light', store);
    expect(readStoredTheme(store)).toBe('light');

    const throwingStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(readStoredTheme(throwingStorage)).toBe('light');
    expect(() => persistTheme('dark', throwingStorage)).not.toThrow();
  });

  it('toggles .dark class and updates theme-color meta tag', () => {
    const { doc, classes, metaAttrs } = createMockDocument();

    applyThemeToDocument('dark', doc);
    expect(classes.has('dark')).toBe(true);
    expect(metaAttrs.get('content')).toBe('#0F1115');

    applyThemeToDocument('light', doc);
    expect(classes.has('dark')).toBe(false);
    expect(metaAttrs.get('content')).toBe('#1F2937');
  });

  it('returns distinct accessible chart palettes for light and dark mode', () => {
    const light = getChartPalette('light');
    const dark = getChartPalette('dark');

    expect(light.totalLine).toBe('#1F2937');
    expect(light.gridStroke).toBe('#ECEEF2');
    expect(light.labelFill).toBe('#111111');

    expect(dark.totalLine).toBe('#F3F4F6');
    expect(dark.gridStroke).toBe('#2A303C');
    expect(dark.labelFill).toBe('#F3F4F6');
  });
});
