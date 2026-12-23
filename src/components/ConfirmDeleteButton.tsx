import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useI18n } from '../store/useLanguageStore';

interface ConfirmDeleteButtonProps {
  label: string;
  confirmLabel?: string;
  warning?: string;
  disabled?: boolean;
  onConfirm: () => void | Promise<void>;
  resetMs?: number;
  compact?: boolean;
}

export const ConfirmDeleteButton: React.FC<ConfirmDeleteButtonProps> = ({
  label,
  confirmLabel,
  warning,
  disabled = false,
  onConfirm,
  resetMs = 5_000,
  compact = false,
}) => {
  const { t } = useI18n();
  const resolvedConfirmLabel = confirmLabel ?? t.common.confirmDelete;

  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  const handleArm = () => {
    clearTimer();
    setArmed(true);
    timerRef.current = window.setTimeout(() => {
      setArmed(false);
      timerRef.current = null;
    }, resetMs);
  };

  const handleCancel = () => {
    clearTimer();
    setArmed(false);
  };

  const handleConfirm = async () => {
    clearTimer();
    setBusy(true);
    try {
      await onConfirm();
      setArmed(false);
    } finally {
      setBusy(false);
    }
  };

  if (!armed) {
    if (compact) {
      return (
        <button
          type="button"
          disabled={disabled || busy}
          onClick={handleArm}
          aria-label={label}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-2 py-1 text-[11px] font-medium text-delta-down transition-colors hover:border-delta-down/40 hover:bg-badge-down-bg/50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          <span>{t.common.delete}</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled={disabled || busy}
        onClick={handleArm}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-3.5 py-2 text-[13px] font-medium text-delta-down transition-colors hover:border-delta-down/40 hover:bg-badge-down-bg/50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }

  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={disabled || busy}
          onClick={handleConfirm}
          className="cursor-pointer rounded-full bg-badge-down-bg px-2.5 py-1 text-[11px] font-semibold text-badge-down-ink transition-colors hover:bg-badge-down-bg/80 disabled:opacity-50"
        >
          {busy ? t.common.deleting : resolvedConfirmLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleCancel}
          className="cursor-pointer rounded-full border border-border-hairline bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted hover:text-ink-primary"
        >
          {t.common.cancel}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-delta-down/30 bg-badge-down-bg/45 p-3">
      {warning && <p className="text-[12px] leading-snug text-badge-down-ink">{warning}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled || busy}
          onClick={handleConfirm}
          className="cursor-pointer rounded-full bg-badge-down-bg px-3.5 py-1.5 text-[12px] font-semibold text-badge-down-ink transition-colors hover:bg-badge-down-bg/80 disabled:opacity-50"
        >
          {busy ? t.common.deleting : resolvedConfirmLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleCancel}
          className="cursor-pointer rounded-full border border-border-hairline bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-muted hover:text-ink-primary"
        >
          {t.common.cancel}
        </button>
        <span className="text-[11px] text-ink-muted">
          {t.common.resetsIn(Math.round(resetMs / 1000))}
        </span>
      </div>
    </div>
  );
};
