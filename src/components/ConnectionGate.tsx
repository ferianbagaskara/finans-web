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
import {
  CURRENCY_LIST,
  DEFAULT_CURRENCY,
  type CurrencyCode,
} from '../engine/currency';
import { createExampleFinanceData } from '../engine/exampleData';
import { formatLastOpened } from '../lib/format';
import { downloadFinerraJsonBackup } from '../storage/csvExport';
import {
  extractDroppedJsonInput,
  formatFinerraFileError,
} from '../storage/fileSystem';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';
import { FinerraLogo, LogoMark } from './Logo';
import { SettingsPopover } from './SettingsPopover';

export const ConnectionGate: React.FC = () => {
  const { lang, t } = useI18n();
  const storageMode = useFinerraStore((s) => s.storageMode);
  const recentFile = useFinerraStore((s) => s.recentFile);
  const bootNotice = useFinerraStore((s) => s.bootNotice);
  const dismissBootNotice = useFinerraStore((s) => s.dismissBootNotice);
  const preservedIncompatibleData = useFinerraStore((s) => s.preservedIncompatibleData);
  const exportPreservedIncompatibleData = useFinerraStore(
    (s) => s.exportPreservedIncompatibleData,
  );
  const discardPreservedIncompatibleData = useFinerraStore(
    (s) => s.discardPreservedIncompatibleData,
  );

  const continueWithRecentFile = useFinerraStore((s) => s.continueWithRecentFile);
  const openLocalFile = useFinerraStore((s) => s.openLocalFile);
  const openDroppedFile = useFinerraStore((s) => s.openDroppedFile);
  const createNewFile = useFinerraStore((s) => s.createNewFile);
  const pushToast = useFinerraStore((s) => s.pushToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);

  const [isDragOver, setIsDragOver] = useState(false);
  const [busyAction, setBusyAction] = useState<'recent' | 'open' | 'create' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [newFileCurrency, setNewFileCurrency] = useState<CurrencyCode>(DEFAULT_CURRENCY);

  const hasRecent = recentFile !== null;
  const formattedLastOpened = recentFile
    ? formatLastOpened(recentFile.lastOpenedAt, lang)
    : null;
  const storageLabel =
    recentFile?.source === 'file_handle' ? t.gate.localFile : t.gate.browserWorkingCopy;
  const recentMetaLine = formattedLastOpened
    ? t.gate.lastOpened(formattedLastOpened, storageLabel)
    : storageLabel;

  const handleContinueRecent = async () => {
    setErrorMessage(null);
    setBusyAction('recent');
    try {
      await continueWithRecentFile();
    } catch (err) {
      setErrorMessage(formatFinerraFileError(err, lang));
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
        setErrorMessage(formatFinerraFileError(err, lang));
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
      setErrorMessage(formatFinerraFileError(err, lang));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateNew = async () => {
    setErrorMessage(null);
    setBusyAction('create');
    try {
      await createNewFile(undefined, newFileCurrency);
    } catch (err) {
      setErrorMessage(formatFinerraFileError(err, lang));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadExampleData = () => {
    setErrorMessage(null);
    try {
      downloadFinerraJsonBackup(createExampleFinanceData(), {
        filename: 'example-finance-data.json',
      });
      pushToast(t.gate.downloadedExampleToast, 'info');
    } catch (err) {
      setErrorMessage(formatFinerraFileError(err, lang));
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
        setErrorMessage(t.gate.invalidDrop);
        return;
      }
      await openDroppedFile(dropped);
    } catch (err) {
      setErrorMessage(formatFinerraFileError(err, lang));
    } finally {
      setBusyAction(null);
    }
  };

  const isBusy = busyAction !== null;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      {/* Minimal Top Header */}
      <header className="w-full">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-4 md:px-6">
          <FinerraLogo markSize={24} />
          <div className="flex items-center">
            <SettingsPopover showCurrency={false} />
          </div>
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
              {t.gate.title}
            </h1>
            <p className="mx-auto mt-2 max-w-[520px] text-[13px] leading-relaxed text-ink-muted md:text-[14px]">
              {t.gate.subtitleBefore}
              <span className="font-medium text-ink-primary">finance-data.json</span>
              {t.gate.subtitleAfter}
            </p>
          </div>

          {/* Non-fatal Corrupted / Preserved Data Notice */}
          {(bootNotice || preservedIncompatibleData) && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-border-hairline bg-canvas/70 px-3.5 py-3 text-[13px] text-ink-primary dark:bg-elevated/70"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p>{bootNotice ?? t.gate.corruptedCacheNotice}</p>
                {preservedIncompatibleData && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          exportPreservedIncompatibleData();
                        } catch (err) {
                          setErrorMessage(formatFinerraFileError(err, lang));
                        }
                      }}
                      className="inline-flex min-h-[32px] cursor-pointer items-center justify-center rounded-full border border-border-hairline bg-surface px-3 py-1 text-[12px] font-medium text-ink-primary transition-colors hover:bg-canvas dark:hover:bg-elevated"
                    >
                      {t.gate.exportPreservedData}
                    </button>
                    <button
                      type="button"
                      onClick={() => void discardPreservedIncompatibleData()}
                      className="inline-flex min-h-[32px] cursor-pointer items-center justify-center rounded-full px-3 py-1 text-[12px] font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink-primary dark:hover:bg-elevated"
                    >
                      {t.gate.discardPreservedData}
                    </button>
                  </div>
                )}
              </div>
              {!preservedIncompatibleData && (
                <button
                  type="button"
                  onClick={dismissBootNotice}
                  aria-label={t.common.dismissNotice}
                  className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Inline Validation / File Error */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-delta-down/30 bg-surface px-3.5 py-3 text-[13px] text-ink-primary"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-delta-down"
                aria-hidden="true"
              />
              <p className="min-w-0 flex-1">{errorMessage}</p>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                aria-label={t.common.dismissError}
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Conditional Recent / Reconnect Panel */}
          {hasRecent && recentFile && (
            <div className="mt-6">
              <p className="mb-2 text-[12px] font-medium text-ink-muted">{t.gate.recent}</p>
              <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-subtle/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-hairline bg-elevated text-ink-primary">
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
                  className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-cta-marigold px-4 py-2 text-[13px] font-semibold text-ink-on-bright transition-colors hover:bg-cta-marigold-hover disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-[40px]"
                >
                  <span>
                    {busyAction === 'recent' ? t.gate.opening : t.gate.continueWithFile}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="my-5 flex items-center gap-3" aria-hidden="true">
                <div className="h-px flex-1 bg-border-hairline" />
                <span className="text-[12px] text-ink-muted">{t.common.or}</span>
                <div className="h-px flex-1 bg-border-hairline" />
              </div>
            </div>
          )}

          {/* Two-Column Action Grid */}
          <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${hasRecent ? '' : 'mt-6'}`}>
            {/* Left: Open Existing (Dropzone) */}
            <div
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={(e) => void handleDrop(e)}
              className={`flex flex-col items-center justify-between rounded-2xl border border-dashed p-5 text-center transition-colors ${
                isDragOver
                  ? 'border-ink-slate bg-canvas/60 dark:bg-elevated/60'
                  : 'border-[#D1D5DB] bg-surface dark:border-border-hairline'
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
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border-hairline bg-subtle/60 text-ink-primary">
                  <FileUp className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3 text-[14px] font-semibold text-ink-primary">
                  {t.gate.dropTitle}
                </h2>
                <p className="mt-1 text-[12px] text-ink-muted">{t.gate.dropCaption}</p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleOpenExisting()}
                className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-full border border-border-hairline bg-elevated px-4 py-2 text-[13px] font-semibold text-ink-primary transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-[40px]"
              >
                {busyAction === 'open' ? t.gate.opening : t.gate.openExisting}
              </button>
            </div>

            {/* Right: Create New File */}
            <div className="flex flex-col items-center justify-between rounded-2xl border border-border-hairline bg-surface p-5 text-center">
              <div className="flex flex-col items-center">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border-hairline bg-subtle/60 text-ink-primary">
                  <FilePlus className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3 text-[14px] font-semibold text-ink-primary">
                  {t.gate.createTitle}
                </h2>
                <p className="mt-1 text-[12px] text-ink-muted">{t.gate.createCaption}</p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <label
                    htmlFor="gate-currency"
                    className="text-[12px] font-medium text-ink-muted"
                  >
                    {t.gate.currencyLabel}
                  </label>
                  <select
                    id="gate-currency"
                    value={newFileCurrency}
                    onChange={(e) => setNewFileCurrency(e.target.value as CurrencyCode)}
                    disabled={isBusy}
                    className="cursor-pointer rounded-full border border-border-hairline bg-elevated px-3 py-1 text-[12px] font-medium text-ink-primary outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-slate disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {CURRENCY_LIST.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleCreateNew()}
                className={`mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-full px-4 py-2 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-[40px] ${
                  hasRecent
                    ? 'bg-pill-active text-pill-active-ink hover:opacity-90'
                    : 'bg-cta-marigold text-ink-on-bright hover:bg-cta-marigold-hover'
                }`}
              >
                {busyAction === 'create' ? t.gate.creating : t.gate.createNew}
              </button>
            </div>
          </div>

          {/* Card Footer */}
          <div className="mt-6 flex flex-col items-center gap-2 border-t border-border-hairline pt-4 text-center text-[12px] text-ink-muted">
            <div className="flex items-center justify-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
              <span>{t.gate.privacyGuarantee}</span>
            </div>
            <p className="text-[12px] text-ink-muted">
              {t.gate.newToFinerra}{' '}
              <button
                type="button"
                onClick={handleDownloadExampleData}
                className="cursor-pointer rounded-sm text-ink-muted underline underline-offset-4 transition-colors hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-slate"
              >
                {t.gate.downloadExample}
              </button>
            </p>
          </div>
        </section>

        {/* Page Footer */}
        <footer className="mt-6 text-center text-[12px] text-ink-muted">
          {t.gate.footer}
        </footer>
      </main>
    </div>
  );
};
