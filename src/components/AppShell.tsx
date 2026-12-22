import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  LayoutDashboard,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { registerWindowFocusCheck } from '../storage/conflictGuard';
import { registerBeforeUnloadGuard } from '../storage/fallback';
import { useFinansStore, type FinansTab } from '../store/useFinansStore';
import { ConflictBanner } from './ConflictBanner';
import { ConnectionGate } from './ConnectionGate';
import { DataExportsModal } from './DataExportsModal';
import { FocusRefreshBanner } from './FocusRefreshBanner';
import { FinansLogo } from './Logo';
import { ToastContainer } from './ToastContainer';

interface NavItem {
  id: FinansTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'wealth', label: 'Wealth', icon: Wallet },
  { id: 'self_debt', label: 'Self-Debt', icon: Clock },
  { id: 'insights', label: 'Insights', icon: TrendingUp },
] as const;

interface AppShellProps {
  children: React.ReactNode;
  onOpenBulkUpdate: () => void;
  onOpenAddPurchase: () => void;
  dataExportsOpen?: boolean;
  onDataExportsOpenChange?: (open: boolean) => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  onOpenBulkUpdate,
  onOpenAddPurchase,
  dataExportsOpen,
  onDataExportsOpenChange,
}) => {
  const activeTab = useFinansStore((s) => s.activeTab);
  const setActiveTab = useFinansStore((s) => s.setActiveTab);
  const privacyBlur = useFinansStore((s) => s.privacyBlur);
  const togglePrivacyBlur = useFinansStore((s) => s.togglePrivacyBlur);

  const fileConnectionStatus = useFinansStore((s) => s.fileConnectionStatus);
  const fileName = useFinansStore((s) => s.fileName);
  const isDirty = useFinansStore((s) => s.isDirty);
  const isSampleData = useFinansStore((s) => s.isSampleData);

  const hydrateStorage = useFinansStore((s) => s.hydrateStorage);
  const checkDiskOnWindowFocus = useFinansStore((s) => s.checkDiskOnWindowFocus);

  const [internalFileMenuOpen, setInternalFileMenuOpen] = useState(false);
  const fileMenuOpen = dataExportsOpen ?? internalFileMenuOpen;
  const setFileMenuOpen = onDataExportsOpenChange ?? setInternalFileMenuOpen;

  useEffect(() => {
    void hydrateStorage();
    const unsubFocus = registerWindowFocusCheck(async () => {
      await checkDiskOnWindowFocus();
    });
    const unsubUnload = registerBeforeUnloadGuard(() => useFinansStore.getState().isDirty);
    return () => {
      unsubFocus();
      unsubUnload();
    };
  }, [hydrateStorage, checkDiskOnWindowFocus]);

  const isSelfDebtTab = activeTab === 'self_debt';
  const primaryCtaLabel = isSelfDebtTab ? 'Add purchase' : 'Update balances';
  const handlePrimaryCta = isSelfDebtTab ? onOpenAddPurchase : onOpenBulkUpdate;

  const statusLabel = (() => {
    if (fileConnectionStatus === 'connected') {
      return isDirty ? `${fileName} · Saving` : `${fileName} · Local`;
    }
    if (fileConnectionStatus === 'needs_permission') {
      return `Reconnect ${fileName}`;
    }
    if (isSampleData) {
      return 'Sample preview';
    }
    return isDirty ? 'Local copy · Unsaved' : `${fileName} · Local copy`;
  })();

  const statusDotColor = (() => {
    if (fileConnectionStatus === 'connected' && !isDirty) return 'bg-delta-up';
    if (fileConnectionStatus === 'needs_permission') return 'bg-cta-marigold';
    if (isDirty) return 'bg-cta-marigold';
    return 'bg-ink-muted';
  })();

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      <header className="sticky top-0 z-30 border-b border-border-hairline/70 bg-canvas/95">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 md:px-6 md:py-4">
          {/* Left: Brand Lockup + Quiet File Status */}
          <div className="flex min-w-0 items-center gap-3">
            <FinansLogo markSize={24} className="shrink-0" />
            <button
              type="button"
              onClick={() => setFileMenuOpen(true)}
              aria-expanded={fileMenuOpen}
              aria-label={`Data and export options (${statusLabel})`}
              className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-2.5 py-1 text-[12px] font-medium text-ink-muted transition-colors hover:text-ink-primary sm:inline-flex"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotColor}`}
                aria-hidden="true"
              />
              <span className="max-w-[180px] truncate">{statusLabel}</span>
              <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
            </button>
          </div>

          {/* Center: Desktop Floating Pill Nav Dock */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full border border-border-hairline bg-surface p-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveTab(item.id)}
                  className={`cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-ink-slate text-white'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Privacy Blur + Single Sunny Marigold Primary CTA */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setFileMenuOpen(true)}
              aria-expanded={fileMenuOpen}
              aria-label={`Data and export options (${statusLabel})`}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border-hairline bg-surface text-ink-muted hover:text-ink-primary sm:hidden"
            >
              <span
                className={`h-2 w-2 rounded-full ${statusDotColor}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={togglePrivacyBlur}
              aria-pressed={privacyBlur}
              aria-label={privacyBlur ? 'Show balances' : 'Hide balances'}
              title={privacyBlur ? 'Show balances (Shift+H)' : 'Hide balances (Shift+H)'}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border-hairline bg-surface text-ink-muted transition-colors hover:text-ink-primary md:h-9 md:w-9"
            >
              {privacyBlur ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handlePrimaryCta}
              aria-label={primaryCtaLabel}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-cta-marigold px-3 text-[13px] font-semibold text-ink-primary transition-colors hover:bg-[#eab024] md:h-9 md:px-4"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{primaryCtaLabel}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 pt-3 pb-24 md:gap-5 md:px-6 md:pt-4 md:pb-10">
        <ConflictBanner />
        <FocusRefreshBanner />
        <ConnectionGate />
        {children}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-border-hairline bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors ${
                  active ? 'bg-ink-slate text-white' : 'text-ink-muted'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <DataExportsModal open={fileMenuOpen} onOpenChange={setFileMenuOpen} />
      <ToastContainer />
    </div>
  );
};
