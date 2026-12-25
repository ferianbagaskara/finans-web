import React from 'react';
import { EyeOff } from 'lucide-react';
import { useI18n } from '../store/useLanguageStore';

interface PrivacyChartPlaceholderProps {
  className?: string;
}

export const PrivacyChartPlaceholder: React.FC<PrivacyChartPlaceholderProps> = ({
  className = 'h-[240px] md:h-[280px]',
}) => {
  const { t } = useI18n();

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-border-hairline bg-canvas/50 px-6 text-center ${className}`}
    >
      <EyeOff className="h-5 w-5 text-ink-muted" aria-hidden="true" />
      <p className="text-[13px] font-medium text-ink-muted">
        {t.common.chartHiddenPrivacy}
      </p>
    </div>
  );
};
