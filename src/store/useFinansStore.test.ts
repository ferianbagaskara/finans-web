import { describe, expect, it, vi } from 'vitest';
import { createSampleFinansData } from '../engine/schema';
import type { FinansData } from '../engine/types';
import { SyncConflictError } from '../storage/conflictGuard';
import {
  savePersistedFileHandle,
  type FileHandleLike,
  type FilePermissionState,
  type FilePickerHost,
} from '../storage/fileSystem';
import { markFallbackDirty } from '../storage/fallback';
import { createMemoryKvStore } from '../storage/kv';
import { createFinansStore } from './useFinansStore';

function createMockHandle(initial: FinansData, permission: FilePermissionState = 'granted') {
  let content = JSON.stringify(initial, null, 2);
  let lastModified = 1_700_000_000_000;
  let perm: FilePermissionState = permission;

  const createWritable = vi.fn(async () => {
    let buffer = '';
    return {
      async write(chunk: string | Blob | BufferSource) {
        buffer = typeof chunk === 'string' ? chunk : '';
      },
      async close() {
        content = buffer;
        lastModified += 1_000;
      },
      async abort() {},
    };
  });

  const handle: FileHandleLike = {
    kind: 'file',
    name: 'finance-data.json',
    async getFile() {
      return new File([content], handle.name, {
        type: 'application/json',
        lastModified,
      });
    },
    createWritable,
    async queryPermission() {
      return perm;
    },
    async requestPermission() {
      perm = 'granted';
      return perm;
    },
  };

  return {
    handle,
    getDiskData: () => JSON.parse(content) as FinansData,
    setDiskData: (next: FinansData) => {
      content = JSON.stringify(next, null, 2);
      lastModified += 5_000;
    },
    setPermission: (next: FilePermissionState) => {
      perm = next;
    },
    createWritable,
  };
}

describe('useFinansStore', () => {
  it('keeps UI session state separate from persisted data and revision', () => {
    const store = createFinansStore({
      kv: createMemoryKvStore(),
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T10:00:00.000Z',
    });

    const initialRev = store.getState().data.meta.revision;
    store.getState().setActiveTab('insights');
    store.getState().setInsightsRange('ALL');
    store.getState().togglePrivacyBlur();
    const toast = store.getState().pushToast('Saved', 'success');

    expect(store.getState().activeTab).toBe('insights');
    expect(store.getState().insightsRange).toBe('ALL');
    expect(store.getState().privacyBlur).toBe(true);
    expect(store.getState().toasts).toHaveLength(1);
    expect(store.getState().data.meta.revision).toBe(initialRev);
    expect(store.getState().isDirty).toBe(false);

    store.getState().dismissToast(toast.id);
    expect(store.getState().toasts).toHaveLength(0);
  });

  it('hydrates sample preview when empty, dirty fallback copy, and needs_permission handle', async () => {
    const emptyKv = createMemoryKvStore();
    const sampleStore = createFinansStore({ kv: emptyKv, today: () => '2026-12-22' });
    await sampleStore.getState().hydrateStorage();
    expect(sampleStore.getState().isHydrated).toBe(true);
    expect(sampleStore.getState().isSampleData).toBe(true);
    expect(sampleStore.getState().storageMode).toBe('fallback');

    const fallbackKv = createMemoryKvStore();
    const customData = createSampleFinansData('2026-12-22');
    customData.meta.revision = 4;
    await markFallbackDirty(customData, {
      fileName: 'tablet.json',
      lastExportedMeta: { revision: 3, updatedAt: customData.meta.updatedAt },
      nowIso: '2026-12-22T11:00:00.000Z',
      kv: fallbackKv,
    });

    const fallbackStore = createFinansStore({ kv: fallbackKv, today: () => '2026-12-22' });
    await fallbackStore.getState().hydrateStorage();
    expect(fallbackStore.getState().isSampleData).toBe(false);
    expect(fallbackStore.getState().isDirty).toBe(true);
    expect(fallbackStore.getState().fileName).toBe('tablet.json');
    expect(fallbackStore.getState().data.meta.revision).toBe(4);

    const fsKv = createMemoryKvStore();
    const diskData = createSampleFinansData('2026-12-22');
    diskData.meta.revision = 7;
    const mockHandle = createMockHandle(diskData, 'prompt');
    await savePersistedFileHandle(mockHandle.handle, fsKv);

    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => [mockHandle.handle]),
      showSaveFilePicker: vi.fn(async () => mockHandle.handle),
    };
    const fsStore = createFinansStore({ kv: fsKv, host, today: () => '2026-12-22' });
    await fsStore.getState().hydrateStorage();
    expect(fsStore.getState().storageMode).toBe('file_system');
    expect(fsStore.getState().fileConnectionStatus).toBe('needs_permission');

    const regranted = await fsStore.getState().regrantFilePermission();
    expect(regranted).toBe(true);
    expect(fsStore.getState().fileConnectionStatus).toBe('connected');
    expect(fsStore.getState().data.meta.revision).toBe(7);
  });

  it('performs full Account, Snapshot, Bulk Update, and Self-Debt CRUD in fallback mode', async () => {
    let clockTick = 0;
    const kv = createMemoryKvStore();
    const downloads: string[] = [];
    const store = createFinansStore({
      kv,
      today: () => '2026-12-22',
      nowIso: () => {
        clockTick += 1;
        return `2026-12-22T12:00:${String(clockTick).padStart(2, '0')}.000Z`;
      },
      downloadTrigger: (_blob, filename) => downloads.push(filename),
    });

    await store.getState().hydrateStorage();

    // Account create with initial balance
    const acc = await store.getState().createAccount({
      id: 'acc-test',
      name: 'SeaBank',
      tier: 'full_liquid',
      category: 'Digital Bank',
      initialBalance: 10_000_000,
    });
    expect(acc.id).toBe('acc-test');
    expect(store.getState().isDirty).toBe(true);
    expect(
      store.getState().data.snapshots.some(
        (s) => s.accountId === 'acc-test' && s.date === '2026-12-22' && s.balance === 10_000_000,
      ),
    ).toBe(true);

    // Same-day bulk update replaces snapshot instead of duplicating
    const revBeforeNoop = store.getState().data.meta.revision;
    await store.getState().bulkUpdateBalances([]);
    expect(store.getState().data.meta.revision).toBe(revBeforeNoop);

    await store.getState().bulkUpdateBalances([
      { accountId: 'acc-test', balance: 12_500_000, note: 'Payday' },
    ]);
    const sameDaySnaps = store
      .getState()
      .data.snapshots.filter((s) => s.accountId === 'acc-test' && s.date === '2026-12-22');
    expect(sameDaySnaps).toHaveLength(1);
    expect(sameDaySnaps[0]?.balance).toBe(12_500_000);

    // Account update clearing optional field
    const updatedAcc = await store.getState().updateAccount('acc-test', {
      name: 'SeaBank Tabungan',
      category: null,
    });
    expect(updatedAcc.name).toBe('SeaBank Tabungan');
    expect('category' in updatedAcc).toBe(false);

    // Snapshot edit and delete
    const snapId = sameDaySnaps[0]!.id;
    const editedSnap = await store.getState().updateSnapshot(snapId, {
      balance: 13_000_000,
      note: null,
    });
    expect(editedSnap.balance).toBe(13_000_000);
    expect('note' in editedSnap).toBe(false);

    // Hard delete account cascades snapshots
    await store.getState().deleteAccount('acc-test');
    expect(store.getState().data.accounts.some((a) => a.id === 'acc-test')).toBe(false);
    expect(store.getState().data.snapshots.some((s) => s.accountId === 'acc-test')).toBe(
      false,
    );

    // Self-debt create, edit, close early, reopen, delete
    const sd = await store.getState().createSelfDebtItem({
      id: 'sd-test',
      name: 'Standing Desk',
      category: 'Workspace',
      purchasePrice: 6_000_000,
      boughtDate: '2026-10-01',
      refreshDate: '2027-10-01',
    });
    expect(sd.id).toBe('sd-test');

    const sdEdited = await store.getState().updateSelfDebtItem('sd-test', {
      purchasePrice: 6_500_000,
      note: 'With cable tray',
    });
    expect(sdEdited.purchasePrice).toBe(6_500_000);

    const closed = await store
      .getState()
      .closeSelfDebtItemEarly('sd-test', '2026-12-22', 2_500_000);
    expect(closed.closedEarlyDate).toBe('2026-12-22');
    expect(closed.resalePrice).toBe(2_500_000);

    const reopened = await store.getState().reopenSelfDebt('sd-test');
    expect('closedEarlyDate' in reopened).toBe(false);
    expect('resalePrice' in reopened).toBe(false);

    await store.getState().deleteSelfDebtItem('sd-test');
    expect(store.getState().data.selfDebtItems.some((i) => i.id === 'sd-test')).toBe(false);

    // Export fallback clears dirty state
    await store.getState().exportFallbackJson('finance-data.json');
    expect(store.getState().isDirty).toBe(false);
    expect(downloads).toEqual(['finance-data.json']);
  });

  it('detects window-focus external changes and handles SyncConflictError recovery', async () => {
    const kv = createMemoryKvStore();
    const initial = createSampleFinansData('2026-12-22');
    initial.meta.revision = 1;
    initial.meta.updatedAt = '2026-12-22T09:00:00.000Z';

    const mock = createMockHandle(initial, 'granted');
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => [mock.handle]),
      showSaveFilePicker: vi.fn(async () => mock.handle),
    };
    const downloaded: string[] = [];

    const store = createFinansStore({
      kv,
      host,
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T10:00:00.000Z',
      downloadTrigger: (_blob, filename) => downloaded.push(filename),
    });

    const opened = await store.getState().openLocalFile();
    expect(opened).toBe(true);
    expect(store.getState().fileConnectionStatus).toBe('connected');

    // Simulate another device writing revision 5 externally
    const externalData: FinansData = {
      ...initial,
      meta: {
        ...initial.meta,
        revision: 5,
        updatedAt: '2026-12-22T09:30:00.000Z',
      },
    };
    mock.setDiskData(externalData);

    // Focus check flags non-blocking newerDiskFile banner
    const focusRes = await store.getState().checkDiskOnWindowFocus();
    expect(focusRes.status).toBe('external_change');
    expect(store.getState().newerDiskFile?.diskMeta.revision).toBe(5);

    // Attempting to save triggers SyncConflictError and populates conflict state
    await expect(
      store.getState().createAccount({
        id: 'acc-conflict',
        name: 'Conflict Account',
        tier: 'full_liquid',
      }),
    ).rejects.toThrow(SyncConflictError);

    expect(store.getState().conflict?.diskMeta.revision).toBe(5);
    expect(store.getState().isDirty).toBe(true);
    // Disk remains untouched at revision 5
    expect(mock.getDiskData().meta.revision).toBe(5);

    // Download local backup before deciding
    store.getState().downloadConflictLocalBackup();
    expect(downloaded[0]).toBe('finance-data-local-backup-2026-12-22.json');

    // Force overwrite writes revision 6 and clears conflict
    await store.getState().overwriteDiskWithLocal();
    expect(store.getState().conflict).toBeNull();
    expect(store.getState().isDirty).toBe(false);
    expect(mock.getDiskData().meta.revision).toBe(6);
    expect(mock.getDiskData().accounts.some((a) => a.id === 'acc-conflict')).toBe(true);

    // Reload from disk adopts external revision 9
    const rev9: FinansData = {
      ...mock.getDiskData(),
      meta: {
        ...mock.getDiskData().meta,
        revision: 9,
        updatedAt: '2026-12-22T11:00:00.000Z',
      },
    };
    mock.setDiskData(rev9);
    await store.getState().reloadFromDisk();
    expect(store.getState().data.meta.revision).toBe(9);
    expect(store.getState().lastSyncedMeta?.revision).toBe(9);
  });
});
