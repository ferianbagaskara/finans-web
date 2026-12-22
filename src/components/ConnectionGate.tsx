import React, { useRef, useState } from 'react';
import { FileJson, FolderOpen, HardDrive, Upload, X } from 'lucide-react';
import { useFinansStore } from '../store/useFinansStore';

export const ConnectionGate: React.FC = () => {
  const storageMode = useFinansStore((s) => s.storageMode);
  const fileConnectionStatus = useFinansStore((s) => s.fileConnectionStatus);
  const fileName = useFinansStore((s) => s.fileName);
  const isSampleData = useFinansStore((s) => s.isSampleData);
  const isHydrated = useFinansStore((s) => s.isHydrated);

  const openLocalFile = useFinansStore((s) => s.openLocalFile);
  const saveAsNewLocalFile = useFinansStore((s) => s.saveAsNewLocalFile);
  const regrantFilePermission = useFinansStore((s) => s.regrantFilePermission);
  const importFallbackJson = useFinansStore((s) => s.importFallbackJson);
  const pushToast = useFinansStore((s) => s.pushToast);

  const [dismissedSample, setDismissedSample] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isHydrated) return null;

  const handleOpenFile = async () => {
    try {
      await openLocalFile();
    } catch {
      pushToast('Could not open the selected JSON file.', 'error');
    }
  };

  const handleSaveNewFile = async () => {
    try {
      await saveAsNewLocalFile();
    } catch {
      pushToast('Could not create local JSON file.', 'error');
    }
  };

  const handleReconnect = async () => {
    try {
      await regrantFilePermission();
    } catch {
      pushToast('Could not reconnect local file.', 'error');
    }
  };

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await importFallbackJson(file);
    } catch {
      pushToast('Invalid FINANS JSON file.', 'error');
    }
  };

  if (fileConnectionStatus === 'needs_permission') {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface px-4 py-3 md:flex-row md:items-center md:justify-between md:rounded-3xl">
        <div className="flex items-center gap-2.5">
          <HardDrive className="h-4 w-4 shrink-0 text-ink-slate" aria-hidden="true" />
          <p className="text-[13px] text-ink-primary">
            <span className="font-semibold">Permission needed</span>{' '}
            <span className="text-ink-muted">to read and save {fileName}.</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReconnect}
            className="cursor-pointer rounded-full bg-ink-slate px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-ink-primary"
          >
            Reconnect {fileName}
          </button>
          {storageMode === 'file_system' && (
            <button
              type="button"
              onClick={handleOpenFile}
              className="cursor-pointer rounded-full border border-border-hairline bg-surface px-3.5 py-1.5 text-[12px] font-medium text-ink-primary hover:bg-canvas"
            >
              Open another file
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!isSampleData || fileConnectionStatus !== 'disconnected' || dismissedSample) {
    return null;
  }

  return (
    <section
      aria-label="Connect your local data file"
      className="rounded-2xl border border-border-hairline bg-surface p-4 md:rounded-3xl md:p-5"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportChange}
      />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-hairline bg-canvas text-ink-slate">
            <FileJson className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary">
              Previewing sample data
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              Connect your local <span className="font-medium text-ink-primary">finance-data.json</span> or import a backup. Everything stays on this device with zero network calls.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {storageMode === 'file_system' && (
            <>
              <button
                type="button"
                onClick={handleOpenFile}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-ink-slate px-3.5 py-2 text-[12px] font-medium text-white hover:bg-ink-primary"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Open finance-data.json
              </button>
              <button
                type="button"
                onClick={handleSaveNewFile}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-3.5 py-2 text-[12px] font-medium text-ink-primary hover:bg-canvas"
              >
                Save as new file
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-medium ${
              storageMode === 'fallback'
                ? 'bg-ink-slate text-white hover:bg-ink-primary'
                : 'border border-border-hairline bg-surface text-ink-primary hover:bg-canvas'
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={() => setDismissedSample(true)}
            aria-label="Continue with sample data"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-2 text-[12px] font-medium text-ink-muted hover:bg-canvas hover:text-ink-primary"
          >
            <span>Dismiss</span>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
