import { useCallback, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { AppShell } from './components/AppShell';
import { BulkUpdateDrawer } from './components/BulkUpdateDrawer';
import { SelfDebtModal } from './components/SelfDebtModal';
import type { Account, SelfDebtItem } from './engine/types';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { InsightsPage } from './pages/InsightsPage';
import { OverviewPage } from './pages/OverviewPage';
import { SelfDebtPage } from './pages/SelfDebtPage';
import { WealthPage } from './pages/WealthPage';
import { useFinansStore } from './store/useFinansStore';

interface AccountModalState {
  open: boolean;
  account: Account | null;
}

interface SelfDebtModalState {
  open: boolean;
  item: SelfDebtItem | null;
}

export function App() {
  const activeTab = useFinansStore((s) => s.activeTab);
  const setActiveTab = useFinansStore((s) => s.setActiveTab);
  const togglePrivacyBlur = useFinansStore((s) => s.togglePrivacyBlur);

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

  const openBulkUpdate = useCallback(() => setBulkUpdateOpen(true), []);
  const openAddAccount = useCallback(
    () => setAccountModal({ open: true, account: null }),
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
    if (activeTab === 'self_debt') {
      openAddPurchase();
    } else {
      openAddAccount();
    }
  }, [activeTab, openAddAccount, openAddPurchase]);

  const anyOverlayOpen =
    bulkUpdateOpen || dataExportsOpen || accountModal.open || selfDebtModal.open;

  useKeyboardShortcuts({
    enabled: !anyOverlayOpen,
    activeTab,
    onSelectTab: setActiveTab,
    onOpenBulkUpdate: openBulkUpdate,
    onOpenAdd: handleOpenAddForTab,
    onTogglePrivacyBlur: togglePrivacyBlur,
  });

  return (
    <AppShell
      onOpenBulkUpdate={openBulkUpdate}
      onOpenAddPurchase={openAddPurchase}
      dataExportsOpen={dataExportsOpen}
      onDataExportsOpenChange={setDataExportsOpen}
    >
      {activeTab === 'overview' && (
        <OverviewPage
          onOpenBulkUpdate={openBulkUpdate}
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

      <BulkUpdateDrawer
        open={bulkUpdateOpen}
        onOpenChange={setBulkUpdateOpen}
        onOpenAddAccount={openAddAccount}
      />

      <AccountModal
        open={accountModal.open}
        account={accountModal.account}
        onOpenChange={(open) =>
          setAccountModal((prev) => ({ ...prev, open }))
        }
      />

      <SelfDebtModal
        open={selfDebtModal.open}
        item={selfDebtModal.item}
        onOpenChange={(open) =>
          setSelfDebtModal((prev) => ({ ...prev, open }))
        }
      />
    </AppShell>
  );
}
