import React from 'react';
import type { InsightsRange } from '../engine/types';
import { useI18n } from '../store/useLanguageStore';

const RANGES: readonly InsightsRange[] = ['6M', '1Y', 'ALL'] as const;

interface RangePillsProps {
  value: InsightsRange;
  onChange: (range: InsightsRange) => void;
  ariaLabel?: string;
}

export const RangePills: React.FC<RangePillsProps> = ({
  value,
  onChange,
  ariaLabel,
}) => {
  const { t } = useI18n();
  return (
    <div
      role="group"
      aria-label={ariaLabel ?? t.common.selectTimeRange}
      className="inline-flex items-center rounded-full border border-border-hairline bg-canvas p-0.5 dark:bg-elevated"
    >
      {RANGES.map((range) => {
        const active = value === range;
        return (
          <button
            key={range}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(range)}
            className={`cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium tabular-nums transition-colors ${
              active
                ? 'bg-pill-active text-pill-active-ink'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            {range}
          </button>
        );
      })}
    </div>
  );
};
