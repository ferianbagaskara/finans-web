import React, { useState } from 'react';
import { AlertTriangle, Download, RefreshCw, Save } from 'lucide-react';
import { useFinansStore } from '../store/useFinansStore';

export const ConflictBanner: React.FC = () => {
  const conflict = useFinansStore((s) => s.conflict);
  const fileName = useFinansStore((s) => s.fileName);
  const downloadConflictLocalBackup = useFinansStore((s) => s.downloadConflictLocalBackup);
  const reloadFromDisk = useFinansStore((s) => s.reloadFromDisk);
  const overwriteDiskWithLocal = useFinansStore((s) => s.overwriteDiskWithLocal);
  const pushToast = useFinansStore((s) => s.pushToast);

  const [busy, setBusy] = useState<'reload' | 'overwrite' | null>(null);

  if (!conflict) return null;

  const handleReload = async () => {
    setBusy('reload');
    try {
      await reloadFromDisk();
    } catch {
      pushToast('Could not reload file from disk.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleOverwrite = async () => {
    setBusy('overwrite');
    try {
      await overwriteDiskWithLocal();
    } catch {
      pushToast('Could not overwrite file on disk.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      role="alert"
      className="rounded-2xl border border-[#DC2626]/30 bg-surface px-4 py-3.5 md:rounded-3xl"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-delta-down"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-ink-primary">
              Save paused: {fileName} changed outside this tab
            </p>
            <p className="mt-0.5 text-[12px] text-ink-muted tabular-nums">
              Expected rev {conflict.expectedMeta.revision}, found rev {conflict.diskMeta.revision} on disk. Choose how to resolve.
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
            Download local copy
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleReload}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-ink-slate px-3 py-1.5 text-[12px] font-medium text-white hover:bg-ink-primary disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Reload latest from file
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleOverwrite}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#DC2626]/40 bg-surface px-3 py-1.5 text-[12px] font-medium text-delta-down hover:bg-canvas disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Overwrite file
          </button>
        </div>
      </div>
    </div>
  );
};
