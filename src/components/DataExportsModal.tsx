import React, { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Download,
  FileSpreadsheet,
  FolderOpen,
  Save,
  Unplug,
  Upload,
  X,
} from 'lucide-react';
import { useFinansStore } from '../store/useFinansStore';

interface DataExportsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const DataExportsModal: React.FC<DataExportsModalProps> = ({
  open,
  onOpenChange,
}) => {
  const storageMode = useFinansStore((s) => s.storageMode);
  const fileConnectionStatus = useFinansStore((s) => s.fileConnectionStatus);
  const fileName = useFinansStore((s) => s.fileName);
  const isDirty = useFinansStore((s) => s.isDirty);
  const isSampleData = useFinansStore((s) => s.isSampleData);

  const openLocalFile = useFinansStore((s) => s.openLocalFile);
  const saveAsNewLocalFile = useFinansStore((s) => s.saveAsNewLocalFile);
  const regrantFilePermission = useFinansStore((s) => s.regrantFilePermission);
  const disconnectLocalFile = useFinansStore((s) => s.disconnectLocalFile);
  const importFallbackJson = useFinansStore((s) => s.importFallbackJson);
  const exportFallbackJson = useFinansStore((s) => s.exportFallbackJson);
  const exportJsonBackup = useFinansStore((s) => s.exportJsonBackup);
  const exportSnapshotsCsv = useFinansStore((s) => s.exportSnapshotsCsv);
  const exportSelfDebtCsv = useFinansStore((s) => s.exportSelfDebtCsv);
  const pushToast = useFinansStore((s) => s.pushToast);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const statusLabel = (() => {
    if (fileConnectionStatus === 'connected') {
      return isDirty ? `${fileName} · Saving` : `${fileName} · Connected`;
    }
    if (fileConnectionStatus === 'needs_permission') {
      return `Permission needed for ${fileName}`;
    }
    if (isSampleData) {
      return 'Sample preview (not yet saved to a file)';
    }
    return isDirty ? `${fileName} · Unsaved local changes` : `${fileName} · Local browser copy`;
  })();

  const statusDotColor = (() => {
    if (fileConnectionStatus === 'connected' && !isDirty) return 'bg-delta-up';
    if (fileConnectionStatus === 'needs_permission' || isDirty) return 'bg-cta-marigold';
    return 'bg-ink-muted';
  })();

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await importFallbackJson(file);
      onOpenChange(false);
    } catch {
      pushToast('Invalid FINANS JSON file.', 'error');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-hairline bg-surface outline-none md:rounded-3xl">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />

          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
            <div>
              <Dialog.Title className="text-[16px] font-semibold text-ink-primary">
                Data & exports
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-ink-muted">
                All data stays local in your browser or your chosen JSON file.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close data and exports dialog"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-muted hover:bg-canvas hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="flex flex-col gap-5 px-5 py-4">
            {/* Status Card */}
            <div className="rounded-xl border border-border-hairline bg-canvas/60 p-3.5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ink-primary">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${statusDotColor}`}
                  aria-hidden="true"
                />
                <span className="truncate">{statusLabel}</span>
              </div>
              <p className="mt-1 pl-4 text-[12px] text-ink-muted">
                {storageMode === 'file_system'
                  ? 'Direct local file mode (File System Access API)'
                  : 'Browser storage + JSON import/export mode'}
              </p>
            </div>

            {/* Local File Controls */}
            <section className="flex flex-col gap-2">
              <h3 className="text-[12px] font-semibold text-ink-muted">Local file</h3>
              <div className="flex flex-col gap-2">
                {fileConnectionStatus === 'needs_permission' && (
                  <button
                    type="button"
                    onClick={() => {
                      void regrantFilePermission().catch(() =>
                        pushToast('Could not reconnect local file.', 'error'),
                      );
                      onOpenChange(false);
                    }}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-ink-slate px-3.5 py-2.5 text-left text-[13px] font-medium text-white hover:bg-ink-primary"
                  >
                    <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Reconnect {fileName}</span>
                  </button>
                )}

                {storageMode === 'file_system' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        void openLocalFile().catch(() =>
                          pushToast('Could not open file.', 'error'),
                        );
                        onOpenChange(false);
                      }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-canvas"
                    >
                      <FolderOpen className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                      <span>Switch / open local file</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void saveAsNewLocalFile().catch(() =>
                          pushToast('Could not save new file.', 'error'),
                        );
                        onOpenChange(false);
                      }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-canvas"
                    >
                      <Save className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                      <span>Save as new file</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-canvas"
                >
                  <Upload className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>Import JSON backup</span>
                </button>

                {fileConnectionStatus !== 'disconnected' && (
                  <button
                    type="button"
                    onClick={() => {
                      void disconnectLocalFile();
                      onOpenChange(false);
                    }}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-muted hover:bg-canvas hover:text-ink-primary"
                  >
                    <Unplug className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Disconnect local file</span>
                  </button>
                )}
              </div>
            </section>

            {/* Export Controls */}
            <section className="flex flex-col gap-2 border-t border-border-hairline pt-4">
              <h3 className="text-[12px] font-semibold text-ink-muted">Exports</h3>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (storageMode === 'fallback') {
                      void exportFallbackJson().catch(() =>
                        pushToast('Could not export JSON.', 'error'),
                      );
                    } else {
                      exportJsonBackup();
                    }
                    onOpenChange(false);
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-canvas"
                >
                  <Download className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>Export finance-data.json</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportSnapshotsCsv();
                    onOpenChange(false);
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-canvas"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>Export Snapshots CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportSelfDebtCsv();
                    onOpenChange(false);
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-canvas"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>Export Self-Debt CSV</span>
                </button>
              </div>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
