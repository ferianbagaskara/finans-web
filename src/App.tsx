import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ConnectionGate } from './components/ConnectionGate';
import { ToastContainer } from './components/ToastContainer';
import type { Account, LiquidityTier, SelfDebtItem } from './engine/types';
import {
  resolveAddTargetForTab,
  useKeyboardShortcuts,
} from './hooks/useKeyboardShortcuts';
import { registerWindowFocusCheck } from './storage/conflictGuard';
import { registerBeforeUnloadGuard } from './storage/fallback';
import { useFinerraStore } from './store/useFinerraStore';

const AppShell = lazy(() =>
  import('./components/AppShell').then((m) => ({ default: m.AppShell })),
);
const OverviewPage = lazy(() =>
  import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage })),
);
const WealthPage = lazy(() =>
  import('./pages/WealthPage').then((m) => ({ default: m.WealthPage })),
);
const SelfDebtPage = lazy(() =>
  import('./pages/SelfDebtPage').then((m) => ({ default: m.SelfDebtPage })),
);
const InsightsPage = lazy(() =>
  import('./pages/InsightsPage').then((m) => ({ default: m.InsightsPage })),
);
const BulkUpdateDrawer = lazy(() =>
  import('./components/BulkUpdateDrawer').then((m) => ({
    default: m.BulkUpdateDrawer,
  })),
);
const AccountModal = lazy(() =>
  import('./components/AccountModal').then((m) => ({ default: m.AccountModal })),
);
const SelfDebtModal = lazy(() =>
  import('./components/SelfDebtModal').then((m) => ({ default: m.SelfDebtModal })),
);

const TabFallback = () => (
  <div
    className="h-[320px] rounded-2xl border border-border-hairline bg-surface"
    aria-busy="true"
  />
);

interface AccountModalState {
  open: boolean;
  account: Account | null;
  defaultTier?: LiquidityTier;
}

interface SelfDebtModalState {
  open: boolean;
  item: SelfDebtItem | null;
}

export function App() {
  const isHydrated = useFinerraStore((s) => s.isHydrated);
  const isDocumentOpen = useFinerraStore((s) => s.isDocumentOpen);
  const activeTab = useFinerraStore((s) => s.activeTab);
  const setActiveTab = useFinerraStore((s) => s.setActiveTab);
  const togglePrivacyBlur = useFinerraStore((s) => s.togglePrivacyBlur);
  const quickSave = useFinerraStore((s) => s.quickSave);
  const hydrateStorage = useFinerraStore((s) => s.hydrateStorage);
  const checkDiskOnWindowFocus = useFinerraStore((s) => s.checkDiskOnWindowFocus);

  const [bulkUpdateOpen, setBulkUpdateOpen] = useState(false);
  const [dataExportsOpen, setDataExportsOpen] = useState(false);
  const [accountModal, setAccountModal] = useState<AccountModalState>({
    open: false,
    account: null,
  });
  const [selfDebtModal, setSelfDebtModal] = useState<SelfDebtModalState>({
    open: false,
    item: null,
  });

  useEffect(() => {
    void hydrateStorage();
    const unsubFocus = registerWindowFocusCheck(async () => {
      await checkDiskOnWindowFocus();
    });
    const unsubUnload = registerBeforeUnloadGuard(() => useFinerraStore.getState().isDirty);
    return () => {
      unsubFocus();
      unsubUnload();
    };
  }, [hydrateStorage, checkDiskOnWindowFocus]);

  useEffect(() => {
    if (!isDocumentOpen) {
      setBulkUpdateOpen(false);
      setDataExportsOpen(false);
      setAccountModal({ open: false, account: null });
      setSelfDebtModal({ open: false, item: null });
    }
  }, [isDocumentOpen]);

  const openBulkUpdate = useCallback(() => setBulkUpdateOpen(true), []);
  const openAddAccount = useCallback(
    (defaultTier?: LiquidityTier) =>
      setAccountModal({ open: true, account: null, defaultTier }),
    [],
  );
  const openEditAccount = useCallback(
    (account: Account) => setAccountModal({ open: true, account }),
    [],
  );
  const openAddPurchase = useCallback(
    () => setSelfDebtModal({ open: true, item: null }),
    [],
  );
  const openEditPurchase = useCallback(
    (item: SelfDebtItem) => setSelfDebtModal({ open: true, item }),
    [],
  );

  const handleOpenAddForTab = useCallback(() => {
    if (resolveAddTargetForTab(activeTab) === 'self_debt') {
      openAddPurchase();
    } else {
      openAddAccount();
    }
  }, [activeTab, openAddAccount, openAddPurchase]);

  const handleQuickSave = useCallback(() => {
    void quickSave();
  }, [quickSave]);

  const anyOverlayOpen =
    bulkUpdateOpen || dataExportsOpen || accountModal.open || selfDebtModal.open;

  useKeyboardShortcuts({
    enabled: isDocumentOpen && !anyOverlayOpen,
    activeTab,
    onSelectTab: setActiveTab,
    onOpenBulkUpdate: openBulkUpdate,
    onOpenAdd: handleOpenAddForTab,
    onTogglePrivacyBlur: togglePrivacyBlur,
    onSave: isDocumentOpen ? handleQuickSave : undefined,
  });

  if (!isHydrated) {
    return <div className="min-h-screen bg-canvas" aria-busy="true" />;
  }

  if (!isDocumentOpen) {
    return (
      <>
        <ConnectionGate />
        <ToastContainer />
      </>
    );
  }

  return (
    <>
      <Suspense fallback={<div className="min-h-screen bg-canvas" aria-busy="true" />}>
        <AppShell
          onOpenBulkUpdate={openBulkUpdate}
          onOpenAddPurchase={openAddPurchase}
          dataExportsOpen={dataExportsOpen}
          onDataExportsOpenChange={setDataExportsOpen}
        >
          <Suspense fallback={<TabFallback />}>
            {activeTab === 'overview' && (
              <OverviewPage
                onOpenBulkUpdate={openBulkUpdate}
                onOpenAddAccount={() => openAddAccount()}
                onOpenAddPurchase={openAddPurchase}
              />
            )}
            {activeTab === 'wealth' && (
              <WealthPage
                onOpenAddAccount={openAddAccount}
                onEditAccount={openEditAccount}
              />
            )}
            {activeTab === 'self_debt' && (
              <SelfDebtPage
                onOpenAddPurchase={openAddPurchase}
                onEditPurchase={openEditPurchase}
              />
            )}
            {activeTab === 'insights' && <InsightsPage />}
          </Suspense>

          <Suspense fallback={null}>
            {bulkUpdateOpen && (
              <BulkUpdateDrawer
                open={bulkUpdateOpen}
                onOpenChange={setBulkUpdateOpen}
                onOpenAddAccount={() => openAddAccount()}
              />
            )}

            {accountModal.open && (
              <AccountModal
                open={accountModal.open}
                account={accountModal.account}
                defaultTier={accountModal.defaultTier}
                onOpenChange={(open) =>
                  setAccountModal((prev) => ({ ...prev, open }))
                }
              />
            )}

            {selfDebtModal.open && (
              <SelfDebtModal
                open={selfDebtModal.open}
                item={selfDebtModal.item}
                onOpenChange={(open) =>
                  setSelfDebtModal((prev) => ({ ...prev, open }))
                }
              />
            )}
          </Suspense>
        </AppShell>
      </Suspense>
      <ToastContainer />
    </>
  );
}
