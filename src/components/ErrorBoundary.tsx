import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { en, getTranslations, readStoredLanguage } from '../i18n';
import {
  recoverAppCacheAndReload,
  resetFinerraBrowserDataAndReload,
} from '../lib/recovery';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isRefreshingCache: boolean;
  isResettingData: boolean;
  confirmResetArmed: boolean;
}

function resolveErrorCopy() {
  try {
    const lang = readStoredLanguage();
    return getTranslations(lang).errorBoundary;
  } catch {
    return en.errorBoundary;
  }
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    isRefreshingCache: false,
    isResettingData: false,
    confirmResetArmed: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message) : String(error ?? 'Unknown error'),
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error is displayed inside the collapsible recovery details panel without leaking balances.
  }

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  private handleRefreshCache = async () => {
    this.setState({ isRefreshingCache: true });
    try {
      await recoverAppCacheAndReload();
    } finally {
      this.setState({ isRefreshingCache: false });
    }
  };

  private handleResetBrowserData = async () => {
    if (!this.state.confirmResetArmed) {
      this.setState({ confirmResetArmed: true });
      return;
    }
    this.setState({ isResettingData: true });
    try {
      await resetFinerraBrowserDataAndReload();
    } finally {
      this.setState({ isResettingData: false, confirmResetArmed: false });
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const copy = resolveErrorCopy();
    const isBusy = this.state.isRefreshingCache || this.state.isResettingData;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12 text-ink-primary">
        <section
          role="alert"
          aria-labelledby="error-boundary-title"
          className="w-full max-w-[520px] rounded-2xl border border-border-hairline bg-surface p-6 md:rounded-3xl md:p-8"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-hairline bg-elevated text-delta-down">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h1
                id="error-boundary-title"
                className="text-[20px] leading-tight font-bold tracking-[-0.02em] text-ink-primary"
              >
                {copy.title}
              </h1>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted md:text-[14px]">
                {copy.description}
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <details className="mt-5 rounded-xl border border-border-hairline bg-canvas/60 px-3.5 py-2.5 text-[12px] text-ink-muted dark:bg-elevated/60">
              <summary className="cursor-pointer font-medium text-ink-primary select-none">
                {copy.detailsLabel}
              </summary>
              <p className="mt-2 break-words text-[12px] leading-relaxed text-ink-muted">
                {this.state.errorMessage}
              </p>
            </details>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={isBusy}
              onClick={this.handleReload}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-cta-marigold px-4 py-2 text-[13px] font-semibold text-ink-on-bright transition-colors hover:bg-cta-marigold-hover disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-[40px]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{copy.reloadApp}</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void this.handleRefreshCache()}
              className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-elevated"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>
                {this.state.isRefreshingCache ? copy.refreshingCache : copy.refreshCache}
              </span>
            </button>
          </div>

          <p className="mt-4 text-center text-[12px] leading-relaxed text-ink-muted">
            {copy.refreshCacheNote}
          </p>

          <details className="mt-5 rounded-xl border border-border-hairline bg-canvas/50 px-3.5 py-2.5 text-[12px] text-ink-muted dark:bg-elevated/50">
            <summary className="cursor-pointer font-medium text-ink-primary select-none">
              {copy.advancedResetSummary}
            </summary>
            <p className="mt-2 leading-relaxed text-ink-muted">
              {copy.resetBrowserDataWarning}
            </p>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void this.handleResetBrowserData()}
              className={`mt-3 inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border px-4 py-2 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                this.state.confirmResetArmed
                  ? 'border-delta-down bg-delta-down text-white hover:opacity-90 dark:text-ink-on-bright'
                  : 'border-border-hairline bg-surface text-delta-down hover:bg-canvas dark:hover:bg-elevated'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {this.state.isResettingData
                  ? copy.resettingBrowserData
                  : this.state.confirmResetArmed
                    ? copy.confirmResetBrowserData
                    : copy.resetBrowserData}
              </span>
            </button>
          </details>
        </section>
      </div>
    );
  }
}
