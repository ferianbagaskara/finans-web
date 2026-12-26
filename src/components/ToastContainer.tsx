import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useFinerraStore, type ToastItem, type ToastKind } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';

const ICON_BY_KIND: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircle2 className="h-4 w-4 shrink-0 text-delta-up" aria-hidden="true" />,
  info: <Info className="h-4 w-4 shrink-0 text-ink-slate" aria-hidden="true" />,
  warning: <AlertTriangle className="h-4 w-4 shrink-0 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />,
  error: <XCircle className="h-4 w-4 shrink-0 text-delta-down" aria-hidden="true" />,
};

interface ToastRowProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

const ToastRow: React.FC<ToastRowProps> = ({ toast, onDismiss }) => {
  const { t } = useI18n();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, toast.durationMs);
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.durationMs, onDismiss]);

  return (
    <div
      role="status"
      className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-border-hairline bg-elevated px-3.5 py-2.5 text-[13px] font-medium text-ink-primary"
    >
      {ICON_BY_KIND[toast.kind]}
      <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={t.common.dismissNotification}
        className="cursor-pointer rounded-full p-1 text-ink-muted hover:bg-canvas hover:text-ink-primary"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const toasts = useFinerraStore((s) => s.toasts);
  const dismissToast = useFinerraStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-24 z-50 flex w-[calc(100vw-2rem)] max-w-[360px] flex-col gap-2 md:right-6 lg:bottom-6"
    >
      {toasts.map((toast) => (
        <ToastRow key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
};
