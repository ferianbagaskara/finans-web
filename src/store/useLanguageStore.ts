import { create } from 'zustand';
import {
  applyLanguageToDocument,
  getLocale,
  getTranslations,
  persistLanguage,
  readStoredLanguage,
  type Language,
} from '../i18n';

interface LanguageStoreState {
  lang: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
}

export const useLanguageStore = create<LanguageStoreState>((set, get) => ({
  lang: readStoredLanguage(),
  setLanguage: (lang) => {
    persistLanguage(lang);
    applyLanguageToDocument(lang);
    set({ lang });
  },
  toggleLanguage: () => {
    const next: Language = get().lang === 'id' ? 'en' : 'id';
    get().setLanguage(next);
  },
}));

export function useI18n() {
  const lang = useLanguageStore((s) => s.lang);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const toggleLanguage = useLanguageStore((s) => s.toggleLanguage);
  return {
    lang,
    locale: getLocale(lang),
    t: getTranslations(lang),
    setLanguage,
    toggleLanguage,
  };
}
