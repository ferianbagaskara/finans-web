import { create } from 'zustand';
import {
  applyThemeToDocument,
  persistTheme,
  readStoredTheme,
  type Theme,
} from '../lib/theme';

interface ThemeStoreState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeStoreState>((set, get) => ({
  theme: readStoredTheme(),
  setTheme: (theme) => {
    persistTheme(theme);
    applyThemeToDocument(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },
}));
