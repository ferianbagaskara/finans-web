import React, { useState } from 'react';
import { AlertTriangle, Download, RefreshCw, Save } from 'lucide-react';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';

export const ConflictBanner: React.FC = () => {
  const { t } = useI18n();
  const conflict = useFinerraStore((s) => s.conflict);
  const fileName = useFinerraStore((s) => s.fileName);
  const downloadConflictLocalBackup = useFinerraStore((s) => s.downloadConflictLocalBackup);
  const reloadFromDisk = useFinerraStore((s) => s.reloadFromDisk);
  const overwriteDiskWithLocal = useFinerraStore((s) => s.overwriteDiskWithLocal);
  const pushToast = useFinerraStore((s) => s.pushToast);

  const [busy, setBusy] = useState<'reload' | 'overwrite' | null>(null);

  if (!conflict) return null;

  const handleReload = async () => {
    setBusy('reload');
    try {
      await reloadFromDisk();
    } catch {
      pushToast(t.banners.reloadFailed, 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleOverwrite = async () => {
    setBusy('overwrite');
    try {
      await overwriteDiskWithLocal();
    } catch {
      pushToast(t.banners.overwriteFailed, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      role="alert"
      className="rounded-2xl border border-delta-down/30 bg-surface px-4 py-3.5 md:rounded-3xl"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-delta-down"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-ink-primary">
              {t.banners.conflictTitle(fileName)}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-muted tabular-nums">
              {t.banners.conflictDetail(
                conflict.expectedMeta.revision,
                conflict.diskMeta.revision,
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadConflictLocalBackup()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-primary hover:bg-canvas"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {t.banners.downloadLocalCopy}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleReload}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-pill-active px-3 py-1.5 text-[12px] font-medium text-pill-active-ink hover:opacity-90 disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.banners.reloadLatest}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleOverwrite}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-delta-down/40 bg-surface px-3 py-1.5 text-[12px] font-medium text-delta-down hover:bg-canvas disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {t.banners.overwriteFile}
          </button>
        </div>
      </div>
    </div>
  );
};
