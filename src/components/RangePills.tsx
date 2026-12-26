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
      className="inline-flex items-center rounded-full border border-border-hairline bg-subtle p-1"
    >
      {RANGES.map((range) => {
        const active = value === range;
        return (
          <button
            key={range}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(range)}
            className={`min-h-[36px] cursor-pointer rounded-full px-3 text-[12px] font-semibold tabular-nums transition-colors lg:min-h-[32px] ${
              active
                ? 'bg-pill-active text-pill-active-ink'
                : 'text-ink-muted-subtle hover:bg-elevated hover:text-ink-primary'
            }`}
          >
            {range}
          </button>
        );
      })}
    </div>
  );
};
