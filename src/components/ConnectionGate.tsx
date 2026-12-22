import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  FilePlus,
  FileText,
  FileUp,
  Lock,
  X,
} from 'lucide-react';
import { createExampleFinanceData } from '../engine/exampleData';
import { formatLastOpened } from '../lib/format';
import { downloadFinansJsonBackup } from '../storage/csvExport';
import {
  extractDroppedJsonInput,
  formatFinansFileError,
} from '../storage/fileSystem';
import { useFinansStore } from '../store/useFinansStore';
import { FinansLogo, LogoMark } from './Logo';

export const ConnectionGate: React.FC = () => {
  const storageMode = useFinansStore((s) => s.storageMode);
  const recentFile = useFinansStore((s) => s.recentFile);

  const continueWithRecentFile = useFinansStore((s) => s.continueWithRecentFile);
  const openLocalFile = useFinansStore((s) => s.openLocalFile);
  const openDroppedFile = useFinansStore((s) => s.openDroppedFile);
  const createNewFile = useFinansStore((s) => s.createNewFile);
  const pushToast = useFinansStore((s) => s.pushToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);

  const [isDragOver, setIsDragOver] = useState(false);
  const [busyAction, setBusyAction] = useState<'recent' | 'open' | 'create' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasRecent = recentFile !== null;
  const formattedLastOpened = recentFile ? formatLastOpened(recentFile.lastOpenedAt) : null;
  const storageLabel =
    recentFile?.source === 'file_handle' ? 'Local file' : 'Browser working copy';
  const recentMetaLine = formattedLastOpened
    ? `Last opened ${formattedLastOpened} · ${storageLabel}`
    : storageLabel;

  const handleContinueRecent = async () => {
    setErrorMessage(null);
    setBusyAction('recent');
    try {
      await continueWithRecentFile();
    } catch (err) {
      setErrorMessage(formatFinansFileError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenExisting = async () => {
    setErrorMessage(null);
    if (storageMode === 'file_system') {
      setBusyAction('open');
      try {
        await openLocalFile();
      } catch (err) {
        setErrorMessage(formatFinansFileError(err));
      } finally {
        setBusyAction(null);
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setBusyAction('open');
    try {
      await openDroppedFile({ kind: 'file', file });
    } catch (err) {
      setErrorMessage(formatFinansFileError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateNew = async () => {
    setErrorMessage(null);
    setBusyAction('create');
    try {
      await createNewFile();
    } catch (err) {
      setErrorMessage(formatFinansFileError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadExampleData = () => {
    setErrorMessage(null);
    try {
      downloadFinansJsonBackup(createExampleFinanceData(), {
        filename: 'example-finance-data.json',
      });
      pushToast(
        'Downloaded example-finance-data.json — drop or open it to test-drive',
        'info',
      );
    } catch (err) {
      setErrorMessage(formatFinansFileError(err));
    }
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragOver(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    setErrorMessage(null);
    setBusyAction('open');

    try {
      const dropped = await extractDroppedJsonInput(
        e.dataTransfer,
        storageMode === 'file_system',
      );
      if (!dropped) {
        setErrorMessage('Please drop a valid finance-data.json file.');
        return;
      }
      await openDroppedFile(dropped);
    } catch (err) {
      setErrorMessage(formatFinansFileError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const isBusy = busyAction !== null;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      {/* Minimal Top Header */}
      <header className="w-full">
        <div className="mx-auto flex max-w-[1280px] items-center px-4 py-4 md:px-6">
          <FinansLogo markSize={24} />
        </div>
      </header>

      {/* Centered Document Gate */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 md:py-12">
        <section
          aria-labelledby="connection-gate-title"
          className="w-full max-w-[680px] rounded-2xl border border-border-hairline bg-surface p-6 md:rounded-3xl md:p-8"
        >
          {/* Card Hero */}
          <div className="text-center">
            <LogoMark size={40} className="mx-auto" />
            <h1
              id="connection-gate-title"
              className="mt-4 text-[22px] leading-tight font-bold tracking-[-0.02em] text-ink-primary md:text-[24px]"
            >
              Open or create your finance data file
            </h1>
            <p className="mx-auto mt-2 max-w-[520px] text-[13px] leading-relaxed text-ink-muted md:text-[14px]">
              FINANS tracks your wealth and self-debt directly on a single{' '}
              <span className="font-medium text-ink-primary">finance-data.json</span> file
              stored on your device. Zero servers, zero accounts, 100% private.
            </p>
          </div>

          {/* Inline Validation / File Error */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#DC2626]/30 bg-surface px-3.5 py-3 text-[13px] text-ink-primary"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-delta-down"
                aria-hidden="true"
              />
              <p className="min-w-0 flex-1">{errorMessage}</p>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                aria-label="Dismiss error"
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Conditional Recent / Reconnect Panel */}
          {hasRecent && recentFile && (
            <div className="mt-6">
              <p className="mb-2 text-[12px] font-medium text-ink-muted">Recent</p>
              <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-canvas/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-hairline bg-surface text-ink-slate">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-ink-primary">
                      {recentFile.fileName}
                    </p>
                    <p className="mt-0.5 text-[12px] text-ink-muted tabular-nums">
                      {recentMetaLine}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleContinueRecent()}
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-cta-marigold px-4 py-2 text-[13px] font-semibold text-ink-primary transition-colors hover:bg-[#eab024] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {busyAction === 'recent' ? 'Opening…' : 'Continue with this file'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="my-5 flex items-center gap-3" aria-hidden="true">
                <div className="h-px flex-1 bg-border-hairline" />
                <span className="text-[12px] text-ink-muted">or</span>
                <div className="h-px flex-1 bg-border-hairline" />
              </div>
            </div>
          )}

          {/* Two-Column Action Grid */}
          <div
            className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${
              hasRecent ? '' : 'mt-6'
            }`}
          >
            {/* Left: Open Existing (Dropzone) */}
            <div
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={(e) => void handleDrop(e)}
              className={`flex flex-col items-center justify-between rounded-2xl border border-dashed p-5 text-center transition-colors ${
                isDragOver
                  ? 'border-ink-slate bg-canvas/60'
                  : 'border-[#D1D5DB] bg-surface'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleFileInputChange(e)}
              />
              <div className="flex flex-col items-center">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border-hairline bg-canvas text-ink-slate">
                  <FileUp className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3 text-[14px] font-semibold text-ink-primary">
                  Drag &amp; drop your finance-data.json here
                </h2>
                <p className="mt-1 text-[12px] text-ink-muted">
                  Reads your portable JSON file locally
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleOpenExisting()}
                className="mt-4 inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-semibold text-ink-primary transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busyAction === 'open' ? 'Opening…' : 'Open existing file...'}
              </button>
            </div>

            {/* Right: Create New File */}
            <div className="flex flex-col items-center justify-between rounded-2xl border border-border-hairline bg-surface p-5 text-center">
              <div className="flex flex-col items-center">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border-hairline bg-canvas text-ink-slate">
                  <FilePlus className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3 text-[14px] font-semibold text-ink-primary">
                  Create a new file
                </h2>
                <p className="mt-1 text-[12px] text-ink-muted">
                  Start fresh with an empty finance-data.json
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleCreateNew()}
                className={`mt-4 inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-full px-4 py-2 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  hasRecent
                    ? 'bg-ink-slate text-white hover:bg-ink-primary'
                    : 'bg-cta-marigold text-ink-primary hover:bg-[#eab024]'
                }`}
              >
                {busyAction === 'create' ? 'Creating…' : 'Create new file'}
              </button>
            </div>
          </div>

          {/* Card Footer */}
          <div className="mt-6 flex flex-col items-center gap-2 border-t border-border-hairline pt-4 text-center text-[12px] text-ink-muted">
            <div className="flex items-center justify-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
              <span>Your file never leaves your device. Strict connect-src &apos;none&apos; enforced.</span>
            </div>
            <p className="text-[12px] text-ink-muted">
              New to FINANS?{' '}
              <button
                type="button"
                onClick={handleDownloadExampleData}
                className="cursor-pointer rounded-sm text-ink-muted underline underline-offset-4 transition-colors hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-slate"
              >
                Download example data to test-drive
              </button>
            </p>
          </div>
        </section>

        {/* Page Footer */}
        <footer className="mt-6 text-center text-[12px] text-ink-muted">
          FINANS · Easy Finance · MIT License
        </footer>
      </main>
    </div>
  );
};
