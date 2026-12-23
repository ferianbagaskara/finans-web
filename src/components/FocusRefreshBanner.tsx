import React, { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useFinansStore } from '../store/useFinansStore';
import { useI18n } from '../store/useLanguageStore';

export const FocusRefreshBanner: React.FC = () => {
  const { t } = useI18n();
  const newerDiskFile = useFinansStore((s) => s.newerDiskFile);
  const conflict = useFinansStore((s) => s.conflict);
  const fileName = useFinansStore((s) => s.fileName);
  const reloadFromDisk = useFinansStore((s) => s.reloadFromDisk);
  const dismissNewerDiskBanner = useFinansStore((s) => s.dismissNewerDiskBanner);
  const pushToast = useFinansStore((s) => s.pushToast);

  const [reloading, setReloading] = useState(false);

  if (!newerDiskFile || conflict) return null;

  const handleReload = async () => {
    setReloading(true);
    try {
      await reloadFromDisk();
    } catch {
      pushToast(t.banners.reloadFailed, 'error');
    } finally {
      setReloading(false);
    }
  };

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-hairline bg-surface px-4 py-2.5 text-[13px]"
    >
      <div className="flex items-center gap-2 text-ink-primary">
        <span
          className="h-2 w-2 rounded-full bg-tier-full-line"
          aria-hidden="true"
        />
        <span className="font-medium">{t.banners.newerFileDetected}</span>
        <span className="text-ink-muted tabular-nums">
          {t.banners.newerFileMeta(fileName, newerDiskFile.diskMeta.revision)}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={reloading}
          onClick={handleReload}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-pill-active px-3 py-1 text-[12px] font-medium text-pill-active-ink hover:opacity-90 disabled:opacity-60"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          {t.banners.reload}
        </button>
        <button
          type="button"
          onClick={dismissNewerDiskBanner}
          aria-label={t.banners.dismissNewerFileAria}
          className="cursor-pointer rounded-full p-1 text-ink-muted hover:bg-canvas hover:text-ink-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
