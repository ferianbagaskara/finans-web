import { describe, expect, it } from 'vitest';
import {
  applyLanguageToDocument,
  en,
  getLocale,
  id,
  LANG_STORAGE_KEY,
  persistLanguage,
  readStoredLanguage,
  type LanguageDocumentLike,
  type LanguageStorageLike,
} from './index';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

function collectStaticStrings(obj: Record<string, unknown>, prefix = ''): Array<{ path: string; value: string }> {
  const entries: Array<{ path: string; value: string }> = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      entries.push({ path, value: v });
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      entries.push(...collectStaticStrings(v as Record<string, unknown>, path));
    }
  }
  return entries;
}

function createMemoryStorage(): LanguageStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('i18n dictionaries & helpers', () => {
  it('maintains exact recursive key parity between en and id', () => {
    expect(collectKeys(id as unknown as Record<string, unknown>)).toEqual(
      collectKeys(en as unknown as Record<string, unknown>),
    );
  });

  it('uses required catchphrases and exact Bahasa Indonesia terminology', () => {
    expect(en.common.catchphrase).toBe('Financial with Luck');
    expect(en.gate.footer).toBe('Finerra · Financial with Luck · © 2026 Ferian Bagaskara');

    expect(id.common.catchphrase).toBe('Ga Bikin Sial Finansial');
    expect(id.gate.footer).toBe('Finerra · Ga Bikin Sial Finansial · © 2026 Ferian Bagaskara');

    // Preserved terms in Bahasa Indonesia
    expect(id.nav.overview).toBe('Overview');
    expect(id.nav.wealth).toBe('Wealth');
    expect(id.nav.selfDebt).toBe('Self-Debt');
    expect(id.nav.insights).toBe('Insights');
    expect(id.tiers.full_liquid.label).toBe('Full-Liquid');
    expect(id.tiers.semi_liquid.label).toBe('Semi-Liquid');
    expect(id.tiers.non_liquid.label).toBe('Non-Liquid');

    // Exact required translations
    expect(id.selfDebt.monthlyBurn).toBe('Beban bulanan');
    expect(id.selfDebt.dailyBurn).toBe('Beban harian');
    expect(id.selfDebt.remainingSelfDebt).toBe('Sisa self-debt');
    expect(id.selfDebt.paidOff).toBe('Lunas');
    expect(id.selfDebt.closedEarly).toBe('Selesai lebih awal');
    expect(id.wealth.addAccount).toBe('Tambah rekening');
    expect(id.shell.addPurchase).toBe('Tambah barang');
    expect(id.shell.updateBalances).toBe('Perbarui saldo');
  });

  it('contains zero forbidden jargon or outdated catchphrase strings', () => {
    const forbidden = [
      /\bamortize\b/i,
      /\bamortization\b/i,
      /\bamortisasi\b/i,
      /\bnet worth\b/i,
      /\barchived\b/i,
      /\beasy finance\b/i,
    ];

    for (const [lang, dict] of [
      ['en', en],
      ['id', id],
    ] as const) {
      const entries = collectStaticStrings(dict as unknown as Record<string, unknown>);
      for (const { path, value } of entries) {
        for (const regex of forbidden) {
          expect(value, `${lang}.${path} matched ${regex}`).not.toMatch(regex);
        }
      }
    }
  });

  it('reads, persists, and applies language preference safely', () => {
    const storage = createMemoryStorage();
    const doc: LanguageDocumentLike = { documentElement: { lang: '' } };

    expect(readStoredLanguage(storage)).toBe('en');
    expect(getLocale('en')).toBe('en-US');
    expect(getLocale('id')).toBe('id-ID');

    persistLanguage('id', storage);
    expect(storage.getItem(LANG_STORAGE_KEY)).toBe('id');
    expect(readStoredLanguage(storage)).toBe('id');

    applyLanguageToDocument('id', doc);
    expect(doc.documentElement.lang).toBe('id');

    applyLanguageToDocument('en', doc);
    expect(doc.documentElement.lang).toBe('en');

    storage.setItem(LANG_STORAGE_KEY, 'fr');
    expect(readStoredLanguage(storage)).toBe('en');
  });
});
