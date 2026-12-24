import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RotateCcw, Trash2 } from 'lucide-react';
import { en, getTranslations, readStoredLanguage } from '../i18n';
import { resetBrowserCacheAndReload } from '../lib/recovery';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isResetting: boolean;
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
    isResetting: false,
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

  private handleResetCache = async () => {
    this.setState({ isResetting: true });
    try {
      await resetBrowserCacheAndReload();
    } finally {
      this.setState({ isResetting: false });
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const copy = resolveErrorCopy();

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
              disabled={this.state.isResetting}
              onClick={this.handleReload}
              className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-cta-marigold px-4 py-2 text-[13px] font-semibold text-ink-on-bright transition-colors hover:bg-[#E5A91E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{copy.reloadApp}</span>
            </button>
            <button
              type="button"
              disabled={this.state.isResetting}
              onClick={() => void this.handleResetCache()}
              className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-elevated"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{this.state.isResetting ? copy.resettingCache : copy.resetCache}</span>
            </button>
          </div>

          <p className="mt-4 text-center text-[12px] leading-relaxed text-ink-muted">
            {copy.resetCacheNote}
          </p>
        </section>
      </div>
    );
  }
}
