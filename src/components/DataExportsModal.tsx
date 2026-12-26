import React, { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Download,
  FileSpreadsheet,
  FolderOpen,
  LogOut,
  Save,
  Upload,
  X,
} from 'lucide-react';
import {
  CURRENCY_LIST,
  DEFAULT_CURRENCY,
  type CurrencyCode,
} from '../engine/currency';
import { formatFinerraFileError } from '../storage/fileSystem';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';

interface DataExportsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const DataExportsModal: React.FC<DataExportsModalProps> = ({
  open,
  onOpenChange,
}) => {
  const { lang, t } = useI18n();
  const storageMode = useFinerraStore((s) => s.storageMode);
  const fileConnectionStatus = useFinerraStore((s) => s.fileConnectionStatus);
  const fileName = useFinerraStore((s) => s.fileName);
  const isDirty = useFinerraStore((s) => s.isDirty);
  const currency = useFinerraStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);

  const openLocalFile = useFinerraStore((s) => s.openLocalFile);
  const saveAsNewLocalFile = useFinerraStore((s) => s.saveAsNewLocalFile);
  const regrantFilePermission = useFinerraStore((s) => s.regrantFilePermission);
  const closeActiveDocument = useFinerraStore((s) => s.closeActiveDocument);
  const setCurrency = useFinerraStore((s) => s.setCurrency);
  const importFallbackJson = useFinerraStore((s) => s.importFallbackJson);
  const exportFallbackJson = useFinerraStore((s) => s.exportFallbackJson);
  const exportJsonBackup = useFinerraStore((s) => s.exportJsonBackup);
  const exportSnapshotsCsv = useFinerraStore((s) => s.exportSnapshotsCsv);
  const exportSelfDebtCsv = useFinerraStore((s) => s.exportSelfDebtCsv);
  const pushToast = useFinerraStore((s) => s.pushToast);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const statusLabel = (() => {
    if (fileConnectionStatus === 'connected') {
      return isDirty
        ? t.dataExports.statusSaving(fileName)
        : t.dataExports.statusConnected(fileName);
    }
    if (fileConnectionStatus === 'needs_permission') {
      return t.dataExports.statusPermissionNeeded(fileName);
    }
    return isDirty
      ? t.dataExports.statusUnsaved(fileName)
      : t.dataExports.statusBrowserCopy(fileName);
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
    } catch (err) {
      pushToast(formatFinerraFileError(err, lang), 'error');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 dark:bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-hairline bg-surface outline-none md:rounded-3xl">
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
                {t.dataExports.title}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-ink-muted">
                {t.dataExports.description}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t.dataExports.closeAria}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-muted hover:bg-subtle hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="flex flex-col gap-5 overflow-y-auto px-5 py-4">
            {/* Status Card */}
            <div className="rounded-xl border border-border-hairline bg-subtle/60 p-3.5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ink-primary">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${statusDotColor}`}
                  aria-hidden="true"
                />
                <span className="truncate">{statusLabel}</span>
              </div>
              <p className="mt-1 pl-4 text-[12px] text-ink-muted">
                {storageMode === 'file_system'
                  ? t.dataExports.modeFileSystem
                  : t.dataExports.modeFallback}
              </p>
            </div>

            {/* Display Currency */}
            <section className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="data-exports-currency"
                  className="text-[12px] font-semibold text-ink-muted"
                >
                  {t.dataExports.currencyHeading}
                </label>
                <select
                  id="data-exports-currency"
                  aria-label={t.dataExports.currencySelectAria}
                  value={currency}
                  onChange={(e) => {
                    const next = e.target.value as CurrencyCode;
                    void setCurrency(next).catch(() =>
                      pushToast(t.dataExports.saveNewFailed, 'error'),
                    );
                  }}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-border-hairline bg-elevated px-3 py-1.5 text-[13px] font-medium text-ink-primary outline-none focus-visible:outline-2 focus-visible:outline-ink-slate lg:min-h-[40px]"
                >
                  {CURRENCY_LIST.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.symbol}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-ink-muted">{t.dataExports.currencyHelper}</p>
            </section>

            {/* Local File Controls */}
            <section className="flex flex-col gap-2">
              <h3 className="text-[12px] font-semibold text-ink-muted">
                {t.dataExports.localFileHeading}
              </h3>
              <div className="flex flex-col gap-2">
                {fileConnectionStatus === 'needs_permission' && (
                  <button
                    type="button"
                    onClick={() => {
                      void regrantFilePermission().catch(() =>
                        pushToast(t.dataExports.reconnectFailed, 'error'),
                      );
                      onOpenChange(false);
                    }}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl bg-pill-active px-3.5 py-2.5 text-left text-[13px] font-medium text-pill-active-ink hover:opacity-90 lg:min-h-[40px]"
                  >
                    <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.dataExports.reconnectFile(fileName)}</span>
                  </button>
                )}

                {storageMode === 'file_system' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        void openLocalFile().catch(() =>
                          pushToast(t.dataExports.openFailed, 'error'),
                        );
                        onOpenChange(false);
                      }}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-subtle lg:min-h-[40px]"
                    >
                      <FolderOpen className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                      <span>{t.dataExports.switchOpenLocal}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void saveAsNewLocalFile().catch(() =>
                          pushToast(t.dataExports.saveNewFailed, 'error'),
                        );
                        onOpenChange(false);
                      }}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-subtle lg:min-h-[40px]"
                    >
                      <Save className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                      <span>{t.dataExports.saveAsNew}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-subtle lg:min-h-[40px]"
                >
                  <Upload className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>{t.dataExports.importJsonBackup}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeActiveDocument();
                    onOpenChange(false);
                  }}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-muted hover:bg-subtle hover:text-ink-primary lg:min-h-[40px]"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.dataExports.closeSwitchFile}</span>
                </button>
              </div>
            </section>

            {/* Export Controls */}
            <section className="flex flex-col gap-2 border-t border-border-hairline pt-4">
              <h3 className="text-[12px] font-semibold text-ink-muted">
                {t.dataExports.exportsHeading}
              </h3>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (storageMode === 'fallback') {
                      void exportFallbackJson().catch(() =>
                        pushToast(t.dataExports.exportJsonFailed, 'error'),
                      );
                    } else {
                      exportJsonBackup();
                    }
                    onOpenChange(false);
                  }}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-subtle lg:min-h-[40px]"
                >
                  <Download className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>{t.dataExports.exportJson}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportSnapshotsCsv();
                    onOpenChange(false);
                  }}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-subtle lg:min-h-[40px]"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>{t.dataExports.exportSnapshotsCsv}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportSelfDebtCsv();
                    onOpenChange(false);
                  }}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-left text-[13px] font-medium text-ink-primary hover:bg-subtle lg:min-h-[40px]"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>{t.dataExports.exportSelfDebtCsv}</span>
                </button>
              </div>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
