import React, { useEffect, useRef, useState } from 'react';
import { Moon, Settings, Sun } from 'lucide-react';
import {
  CURRENCY_LIST,
  DEFAULT_CURRENCY,
  type CurrencyCode,
} from '../engine/currency';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';
import { useThemeStore } from '../store/useThemeStore';

interface SettingsPopoverProps {
  showCurrency?: boolean;
  className?: string;
}

export const SettingsPopover: React.FC<SettingsPopoverProps> = ({
  showCurrency = false,
  className = '',
}) => {
  const { lang, setLanguage, t } = useI18n();
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  const currency = useFinerraStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);
  const setCurrency = useFinerraStore((s) => s.setCurrency);
  const pushToast = useFinerraStore((s) => s.pushToast);

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t.settings.openAria}
        title={t.settings.title}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline bg-elevated text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary lg:h-10 lg:w-10 ${className}`}
      >
        <Settings className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.settings.title}
          className="fixed right-4 top-[4.75rem] z-50 w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-border-hairline bg-elevated p-4 lg:absolute lg:top-full lg:right-0 lg:mt-2"
        >
          <h2 className="text-[14px] font-semibold text-ink-primary">
            {t.settings.title}
          </h2>

          <div className="mt-4 flex flex-col gap-4">
            {/* Section 1: Appearance */}
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-ink-muted">
                {t.settings.appearance}
              </p>
              <div
                role="group"
                aria-label={t.settings.appearance}
                className="grid grid-cols-2 gap-1 rounded-full border border-border-hairline bg-subtle p-1"
              >
                <button
                  type="button"
                  aria-pressed={theme === 'light'}
                  onClick={() => setTheme('light')}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold transition-colors ${
                    theme === 'light'
                      ? 'bg-pill-active text-pill-active-ink'
                      : 'text-ink-muted-subtle hover:bg-elevated hover:text-ink-primary'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.settings.light}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={theme === 'dark'}
                  onClick={() => setTheme('dark')}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold transition-colors ${
                    theme === 'dark'
                      ? 'bg-pill-active text-pill-active-ink'
                      : 'text-ink-muted-subtle hover:bg-elevated hover:text-ink-primary'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.settings.dark}</span>
                </button>
              </div>
            </div>

            {/* Section 2: Language */}
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-ink-muted">
                {t.settings.language}
              </p>
              <div
                role="group"
                aria-label={t.settings.language}
                className="grid grid-cols-2 gap-1 rounded-full border border-border-hairline bg-subtle p-1"
              >
                <button
                  type="button"
                  aria-pressed={lang === 'en'}
                  onClick={() => setLanguage('en')}
                  className={`min-h-[40px] cursor-pointer rounded-full px-2.5 text-[12px] font-semibold transition-colors ${
                    lang === 'en'
                      ? 'bg-pill-active text-pill-active-ink'
                      : 'text-ink-muted-subtle hover:bg-elevated hover:text-ink-primary'
                  }`}
                >
                  {t.settings.english}
                </button>
                <button
                  type="button"
                  aria-pressed={lang === 'id'}
                  onClick={() => setLanguage('id')}
                  className={`min-h-[40px] cursor-pointer rounded-full px-2.5 text-[12px] font-semibold transition-colors ${
                    lang === 'id'
                      ? 'bg-pill-active text-pill-active-ink'
                      : 'text-ink-muted-subtle hover:bg-elevated hover:text-ink-primary'
                  }`}
                >
                  {t.settings.indonesia}
                </button>
              </div>
            </div>

            {/* Section 3: Currency (in-app only) */}
            {showCurrency && (
              <div className="border-t border-border-hairline pt-3">
                <label
                  htmlFor="settings-currency-select"
                  className="mb-1.5 block text-[12px] font-medium text-ink-muted"
                >
                  {t.settings.currency}
                </label>
                <select
                  id="settings-currency-select"
                  aria-label={t.settings.currencySelectAria}
                  value={currency}
                  onChange={(e) => {
                    const next = e.target.value as CurrencyCode;
                    void setCurrency(next).catch(() =>
                      pushToast(t.dataExports.saveNewFailed, 'error'),
                    );
                  }}
                  className="min-h-[44px] w-full cursor-pointer rounded-xl border border-border-hairline bg-surface px-3 py-2 text-[13px] font-medium text-ink-primary outline-none focus-visible:outline-2 focus-visible:outline-ink-slate lg:min-h-[40px]"
                >
                  {CURRENCY_LIST.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol})
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] leading-snug text-ink-muted">
                  {t.settings.currencyCaption}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
