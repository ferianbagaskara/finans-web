import React from 'react';
import { useI18n } from '../store/useLanguageStore';

interface LanguageToggleButtonProps {
  className?: string;
}

export const LanguageToggleButton: React.FC<LanguageToggleButtonProps> = ({
  className = '',
}) => {
  const { lang, t, toggleLanguage } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={t.common.switchLanguage}
      title={t.common.switchLanguage}
      className={`inline-flex h-10 cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-elevated px-2.5 text-[11px] font-semibold tracking-[0.02em] transition-colors hover:border-ink-slate/40 md:h-9 ${className}`}
    >
      <span className={lang === 'en' ? 'text-ink-primary' : 'text-ink-muted'}>EN</span>
      <span className="text-border-hairline" aria-hidden="true">
        |
      </span>
      <span className={lang === 'id' ? 'text-ink-primary' : 'text-ink-muted'}>ID</span>
    </button>
  );
};
