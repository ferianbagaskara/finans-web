import React, { useState } from 'react';
import {
  Clock,
  Eye,
  EyeOff,
  LayoutDashboard,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useFinerraStore, type FinerraTab } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';
import { ConflictBanner } from './ConflictBanner';
import { DataExportsModal } from './DataExportsModal';
import { FileStatusPill } from './FileStatusPill';
import { FocusRefreshBanner } from './FocusRefreshBanner';
import { FinerraLogo } from './Logo';
import { SettingsPopover } from './SettingsPopover';

interface NavItem {
  id: FinerraTab;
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
  const { t } = useI18n();
  const activeTab = useFinerraStore((s) => s.activeTab);
  const setActiveTab = useFinerraStore((s) => s.setActiveTab);
  const privacyBlur = useFinerraStore((s) => s.privacyBlur);
  const togglePrivacyBlur = useFinerraStore((s) => s.togglePrivacyBlur);

  const [internalFileMenuOpen, setInternalFileMenuOpen] = useState(false);
  const fileMenuOpen = dataExportsOpen ?? internalFileMenuOpen;
  const setFileMenuOpen = onDataExportsOpenChange ?? setInternalFileMenuOpen;

  const isSelfDebtTab = activeTab === 'self_debt';
  const primaryCtaLabel = isSelfDebtTab ? t.shell.addPurchase : t.shell.updateBalances;
  const handlePrimaryCta = isSelfDebtTab ? onOpenAddPurchase : onOpenBulkUpdate;

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      <header className="relative z-20 bg-canvas">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-2 px-4 py-4 max-[360px]:gap-1 md:px-6 lg:grid lg:grid-cols-[auto_auto_minmax(0,1fr)] lg:items-center lg:gap-3 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          {/* Left: Brand Lockup */}
          <div className="flex min-w-0 items-center">
            <FinerraLogo markSize={24} hideWordmarkOnTiny className="shrink-0" />
          </div>

          {/* Center: Desktop Floating Pill Nav Dock */}
          <nav
            aria-label={t.nav.primaryAria}
            className="hidden h-[50px] items-center gap-1 rounded-full border border-border-hairline bg-elevated p-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-pill-active text-pill-active-ink'
                      : 'text-ink-muted hover:bg-subtle hover:text-ink-primary'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: File Status Pill · Privacy Toggle · Settings Gear · Primary CTA */}
          <div className="flex shrink-0 items-center justify-end gap-1.5 max-[360px]:gap-1 md:gap-2">
            <FileStatusPill onOpenDataExports={() => setFileMenuOpen(true)} />

            <button
              type="button"
              onClick={togglePrivacyBlur}
              aria-pressed={privacyBlur}
              aria-label={privacyBlur ? t.shell.showBalances : t.shell.hideBalances}
              title={privacyBlur ? t.shell.showBalancesTitle : t.shell.hideBalancesTitle}
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline bg-elevated text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary lg:h-10 lg:w-10"
            >
              {privacyBlur ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <SettingsPopover showCurrency />

            <button
              type="button"
              onClick={handlePrimaryCta}
              aria-label={primaryCtaLabel}
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-cta-marigold px-0 text-[13px] font-semibold text-ink-on-bright transition-colors hover:bg-cta-marigold-hover sm:w-auto sm:px-4 lg:h-10"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{primaryCtaLabel}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pt-2 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:gap-5 md:px-6 lg:pt-3 lg:pb-12">
        <ConflictBanner />
        <FocusRefreshBanner />
        {children}
      </main>

      {/* Mobile & Tablet Floating Bottom Pill Nav */}
      <nav
        aria-label={t.nav.mobileAria}
        className="fixed inset-x-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[448px] rounded-full border border-border-hairline bg-elevated p-1.5 lg:hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[48px] min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-pill-active text-pill-active-ink'
                    : 'text-ink-muted-subtle hover:bg-subtle hover:text-ink-primary'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <DataExportsModal open={fileMenuOpen} onOpenChange={setFileMenuOpen} />
    </div>
  );
};
