import { en, type TranslationDict } from './en';
import { id } from './id';

export type Language = 'en' | 'id';
export type LocaleCode = 'en-US' | 'id-ID';

export const LANG_STORAGE_KEY = 'finerra-lang';

export interface LanguageStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

export interface LanguageDocumentLike {
  documentElement: {
    lang: string;
  };
}

const DICTIONARIES: Record<Language, TranslationDict> = {
  en,
  id,
};

function getDefaultStorage(): LanguageStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredLanguage(
  storage?: Pick<LanguageStorageLike, 'getItem' | 'removeItem'> | null,
): Language {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return 'en';
  try {
    const value = target.getItem(LANG_STORAGE_KEY);
    if (value === 'id') return 'id';
    if (value === 'en') return 'en';
    if (value === null) {
      return 'en';
    }
    try {
      target.removeItem?.(LANG_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors.
    }
    return 'en';
  } catch {
    return 'en';
  }
}

export function persistLanguage(
  lang: Language,
  storage?: Pick<LanguageStorageLike, 'setItem'> | null,
): void {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return;
  try {
    target.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function applyLanguageToDocument(
  lang: Language,
  doc?: LanguageDocumentLike | null,
): void {
  const target =
    doc === undefined ? (typeof document !== 'undefined' ? document : null) : doc;
  if (!target) return;
  target.documentElement.lang = lang;
}

export function initLanguage(): Language {
  const lang = readStoredLanguage();
  applyLanguageToDocument(lang);
  return lang;
}

export function getLocale(lang: Language): LocaleCode {
  return lang === 'id' ? 'id-ID' : 'en-US';
}

export function getTranslations(lang: Language): TranslationDict {
  return DICTIONARIES[lang];
}

export { en, id };
export type { TranslationDict };
