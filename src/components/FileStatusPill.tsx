import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FolderOpen,
  LogOut,
} from 'lucide-react';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';

interface FileStatusPillProps {
  onOpenDataExports: () => void;
}

export const FileStatusPill: React.FC<FileStatusPillProps> = ({
  onOpenDataExports,
}) => {
  const { t } = useI18n();
  const fileConnectionStatus = useFinerraStore((s) => s.fileConnectionStatus);
  const fileName = useFinerraStore((s) => s.fileName);
  const isDirty = useFinerraStore((s) => s.isDirty);
  const isSaving = useFinerraStore((s) => s.isSaving);

  const exportJsonBackup = useFinerraStore((s) => s.exportJsonBackup);
  const quickSave = useFinerraStore((s) => s.quickSave);
  const regrantFilePermission = useFinerraStore((s) => s.regrantFilePermission);
  const closeActiveDocument = useFinerraStore((s) => s.closeActiveDocument);
  const pushToast = useFinerraStore((s) => s.pushToast);

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isConnected = fileConnectionStatus === 'connected';
  const needsPermission = fileConnectionStatus === 'needs_permission';
  const needsManualSave = !isConnected && isDirty;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const statusLabel = (() => {
    if (isSaving) return t.filePill.saving;
    if (needsPermission) return t.filePill.reconnect;
    if (needsManualSave) return t.filePill.saveJson;
    return t.filePill.saved;
  })();

  const statusSubtitle = (() => {
    if (isConnected) return t.filePill.autoSavingToDevice;
    if (needsPermission) return t.filePill.permissionNeededSubtitle;
    return t.filePill.browserCopySubtitle;
  })();

  const dotClass = (() => {
    if (isSaving || needsPermission || needsManualSave) return 'bg-[#F59E0B]';
    if (isConnected) return 'bg-delta-up';
    return 'bg-tier-full-line';
  })();

  const handleManualSaveClick = () => {
    setOpen(false);
    void quickSave().catch(() => {
      pushToast(t.dataExports.exportJsonFailed, 'error');
    });
  };

  const handleDownloadBackup = () => {
    setOpen(false);
    if (!isConnected) {
      void quickSave().catch(() => {
        pushToast(t.dataExports.exportJsonFailed, 'error');
      });
      return;
    }
    try {
      exportJsonBackup();
    } catch {
      pushToast(t.dataExports.exportJsonFailed, 'error');
    }
  };

  const handleExportCsv = () => {
    setOpen(false);
    onOpenDataExports();
  };

  const handleReconnect = () => {
    setOpen(false);
    void regrantFilePermission().catch(() => {
      pushToast(t.dataExports.reconnectFailed, 'error');
    });
  };

  const handleCloseSwitch = () => {
    setOpen(false);
    closeActiveDocument();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      {needsManualSave ? (
        <div className="inline-flex h-11 items-center overflow-hidden rounded-full border border-[#F59E0B]/70 bg-elevated lg:h-10">
          <button
            type="button"
            onClick={handleManualSaveClick}
            className="inline-flex h-full cursor-pointer items-center gap-1 whitespace-nowrap px-2.5 text-[12px] font-semibold text-ink-primary transition-colors hover:bg-subtle max-[360px]:gap-1 max-[360px]:px-2 max-[360px]:text-[11px] sm:gap-1.5 sm:px-3"
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F59E0B]"
              aria-hidden="true"
            />
            <span>{t.filePill.saveJson}</span>
            <Download className="hidden h-3.5 w-3.5 shrink-0 text-ink-muted sm:block" aria-hidden="true" />
          </button>
          <span className="h-4 w-px bg-[#F59E0B]/40" aria-hidden="true" />
          <button
            ref={triggerRef}
            type="button"
            aria-label={t.filePill.moreOptionsAria}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex h-full cursor-pointer items-center justify-center px-2 text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary max-[360px]:px-1.5"
          >
            <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          aria-label={t.filePill.menuAria(statusLabel)}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-border-hairline bg-elevated px-2.5 text-[12px] font-medium text-ink-primary transition-colors hover:bg-subtle max-[360px]:gap-1 max-[360px]:px-2 max-[360px]:text-[11px] sm:px-3 lg:h-10"
        >
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`}
            aria-hidden="true"
          />
          <span>{statusLabel}</span>
          <ChevronDown
            className="h-3.5 w-3.5 shrink-0 text-ink-muted"
            aria-hidden="true"
          />
        </button>
      )}

      {open && (
        <div
          role="menu"
          aria-label={t.filePill.menuAria(fileName)}
          className="fixed right-4 top-[4.75rem] z-50 w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-border-hairline bg-elevated p-2 lg:absolute lg:top-full lg:right-0 lg:mt-2"
        >
          <div className="border-b border-border-hairline px-3 py-2">
            <p className="truncate text-[13px] font-semibold text-ink-primary">
              {fileName}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-muted">{statusSubtitle}</p>
          </div>

          <div className="mt-1 flex flex-col gap-0.5">
            {needsPermission && (
              <button
                type="button"
                role="menuitem"
                onClick={handleReconnect}
                className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-subtle lg:min-h-[40px]"
              >
                <FolderOpen
                  className="h-4 w-4 shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
                <span className="truncate">{t.dataExports.reconnectFile(fileName)}</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={handleDownloadBackup}
              className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-subtle lg:min-h-[40px]"
            >
              <Download
                className="h-4 w-4 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
              <span>{t.filePill.downloadBackupJson}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={handleExportCsv}
              className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-subtle lg:min-h-[40px]"
            >
              <FileSpreadsheet
                className="h-4 w-4 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
              <span>{t.filePill.exportCsv}</span>
            </button>

            <div className="my-1 h-px bg-border-hairline" aria-hidden="true" />

            <button
              type="button"
              role="menuitem"
              onClick={handleCloseSwitch}
              className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary lg:min-h-[40px]"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.filePill.closeSwitchFile}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
