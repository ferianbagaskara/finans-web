import { describe, expect, it, vi } from 'vitest';
import type { FinerraData } from '../engine/types';
import { computeWealthSummary } from '../engine/wealth';
import { SyncConflictError } from '../storage/conflictGuard';
import {
  savePersistedFileHandle,
  savePersistedFileHandleMeta,
  type FileHandleLike,
  type FilePermissionState,
  type FilePickerHost,
} from '../storage/fileSystem';
import { markFallbackDirty } from '../storage/fallback';
import { createMemoryKvStore } from '../storage/kv';
import { createFinerraStore } from './useFinerraStore';

function makeTestData(revision = 1, updatedAt = '2026-12-22T09:00:00.000Z'): FinerraData {
  return {
    schemaVersion: 1,
    meta: { revision, updatedAt, currency: 'IDR' },
    accounts: [{ id: 'acc-1', name: 'BCA Main', tier: 'full_liquid' }],
    snapshots: [{ id: 's-1', accountId: 'acc-1', date: '2026-12-22', balance: 15_000_000 }],
    selfDebtItems: [],
  };
}

function createMockHandle(initial: FinerraData, permission: FilePermissionState = 'granted') {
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
    getDiskData: () => JSON.parse(content) as FinerraData,
    setDiskData: (next: FinerraData) => {
      content = JSON.stringify(next, null, 2);
      lastModified += 5_000;
    },
    setPermission: (next: FilePermissionState) => {
      perm = next;
    },
    createWritable,
  };
}

describe('useFinerraStore', () => {
  it('keeps UI session state separate from persisted data and revision', () => {
    const store = createFinerraStore({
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

  it('never auto-loads sample data and exposes recent file metadata without bypassing the gate', async () => {
    const emptyKv = createMemoryKvStore();
    const freshStore = createFinerraStore({ kv: emptyKv, today: () => '2026-12-22' });
    await freshStore.getState().hydrateStorage();
    expect(freshStore.getState().isHydrated).toBe(true);
    expect(freshStore.getState().isDocumentOpen).toBe(false);
    expect(freshStore.getState().recentFile).toBeNull();
    expect(freshStore.getState().data.accounts).toEqual([]);
    expect(freshStore.getState().data.snapshots).toEqual([]);
    expect(freshStore.getState().data.selfDebtItems).toEqual([]);
    expect(freshStore.getState().storageMode).toBe('fallback');

    const fallbackKv = createMemoryKvStore();
    const customData = makeTestData(4);
    await markFallbackDirty(customData, {
      fileName: 'tablet.json',
      lastExportedMeta: { revision: 3, updatedAt: customData.meta.updatedAt },
      nowIso: '2026-12-22T11:00:00.000Z',
      kv: fallbackKv,
    });

    const fallbackStore = createFinerraStore({ kv: fallbackKv, today: () => '2026-12-22' });
    await fallbackStore.getState().hydrateStorage();
    expect(fallbackStore.getState().isDocumentOpen).toBe(false);
    expect(fallbackStore.getState().recentFile).toEqual({
      source: 'fallback_copy',
      fileName: 'tablet.json',
      lastOpenedAt: '2026-12-22T11:00:00.000Z',
      isDirty: true,
    });
    expect(fallbackStore.getState().isDirty).toBe(true);
    expect(fallbackStore.getState().data.meta.revision).toBe(4);

    const continuedFallback = await fallbackStore.getState().continueWithRecentFile();
    expect(continuedFallback).toBe(true);
    expect(fallbackStore.getState().isDocumentOpen).toBe(true);

    fallbackStore.getState().closeActiveDocument();
    expect(fallbackStore.getState().isDocumentOpen).toBe(false);
    expect(fallbackStore.getState().recentFile?.fileName).toBe('tablet.json');

    const fsKv = createMemoryKvStore();
    const diskData = makeTestData(7);
    const mockHandle = createMockHandle(diskData, 'prompt');
    await savePersistedFileHandle(mockHandle.handle, fsKv);
    await savePersistedFileHandleMeta(
      { fileName: 'finance-data.json', lastOpenedAt: '2026-12-22T08:00:00.000Z' },
      fsKv,
    );

    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => [mockHandle.handle]),
      showSaveFilePicker: vi.fn(async () => mockHandle.handle),
    };
    const fsStore = createFinerraStore({ kv: fsKv, host, today: () => '2026-12-22' });
    await fsStore.getState().hydrateStorage();
    expect(fsStore.getState().storageMode).toBe('file_system');
    expect(fsStore.getState().fileConnectionStatus).toBe('needs_permission');
    expect(fsStore.getState().isDocumentOpen).toBe(false);
    expect(fsStore.getState().recentFile).toEqual({
      source: 'file_handle',
      fileName: 'finance-data.json',
      lastOpenedAt: '2026-12-22T08:00:00.000Z',
      isDirty: false,
    });

    const continuedHandle = await fsStore.getState().continueWithRecentFile();
    expect(continuedHandle).toBe(true);
    expect(fsStore.getState().fileConnectionStatus).toBe('connected');
    expect(fsStore.getState().isDocumentOpen).toBe(true);
    expect(fsStore.getState().data.meta.revision).toBe(7);

    fsStore.getState().closeActiveDocument();
    expect(fsStore.getState().isDocumentOpen).toBe(false);
    expect(fsStore.getState().recentFile?.source).toBe('file_handle');
  });

  it('creates empty files cleanly in both file system and fallback modes and validates drops', async () => {
    const fsKv = createMemoryKvStore();
    const initialMock = createMockHandle(makeTestData(), 'granted');
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => [initialMock.handle]),
      showSaveFilePicker: vi.fn(async () => initialMock.handle),
    };
    const fsStore = createFinerraStore({
      kv: fsKv,
      host,
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T12:00:00.000Z',
    });

    const createdFs = await fsStore.getState().createNewFile('finance-data.json');
    expect(createdFs).toBe(true);
    expect(fsStore.getState().isDocumentOpen).toBe(true);
    expect(fsStore.getState().isDirty).toBe(false);
    expect(initialMock.getDiskData()).toEqual({
      schemaVersion: 1,
      meta: { revision: 1, updatedAt: '2026-12-22T12:00:00.000Z', currency: 'IDR' },
      accounts: [],
      snapshots: [],
      selfDebtItems: [],
    });

    const fallbackStore = createFinerraStore({
      kv: createMemoryKvStore(),
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T12:30:00.000Z',
    });
    const createdFallback = await fallbackStore.getState().createNewFile();
    expect(createdFallback).toBe(true);
    expect(fallbackStore.getState().isDocumentOpen).toBe(true);
    expect(fallbackStore.getState().isDirty).toBe(true);
    expect(fallbackStore.getState().data.accounts).toEqual([]);

    // Reject invalid dropped file without opening the gate
    const gatedStore = createFinerraStore({
      kv: createMemoryKvStore(),
      today: () => '2026-12-22',
    });
    const badFile = new File(['{broken'], 'bad.json', { type: 'application/json' });
    await expect(
      gatedStore.getState().openDroppedFile({ kind: 'file', file: badFile }),
    ).rejects.toThrow();
    expect(gatedStore.getState().isDocumentOpen).toBe(false);

    // Accept valid dropped Chromium handle
    const validMock = createMockHandle(makeTestData(3), 'granted');
    const dropStore = createFinerraStore({
      kv: createMemoryKvStore(),
      host,
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T13:00:00.000Z',
    });
    const droppedOk = await dropStore
      .getState()
      .openDroppedFile({ kind: 'handle', handle: validMock.handle });
    expect(droppedOk).toBe(true);
    expect(dropStore.getState().isDocumentOpen).toBe(true);
    expect(dropStore.getState().fileConnectionStatus).toBe('connected');
    expect(dropStore.getState().data.meta.revision).toBe(3);
  });

  it('performs full Account, Snapshot, Bulk Update, and Self-Debt CRUD in fallback mode', async () => {
    let clockTick = 0;
    const kv = createMemoryKvStore();
    const downloads: string[] = [];
    const store = createFinerraStore({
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
    const initial = makeTestData(1, '2026-12-22T09:00:00.000Z');

    const mock = createMockHandle(initial, 'granted');
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => [mock.handle]),
      showSaveFilePicker: vi.fn(async () => mock.handle),
    };
    const downloaded: string[] = [];

    const store = createFinerraStore({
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
    const externalData: FinerraData = {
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
    const rev9: FinerraData = {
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

  it('surfaces newly created accounts immediately in Wealth summary, Overview top-3, and persists to disk', async () => {
    const kv = createMemoryKvStore();
    const mock = createMockHandle(makeTestData(1, '2026-12-22T09:00:00.000Z'), 'granted');
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => [mock.handle]),
      showSaveFilePicker: vi.fn(async () => mock.handle),
    };

    const store = createFinerraStore({
      kv,
      host,
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T10:00:00.000Z',
    });

    await store.getState().openLocalFile();

    // Create account with initial balance high enough to rank in Overview top-3
    await store.getState().createAccount({
      id: 'acc-new-funded',
      name: 'Blu Savings',
      tier: 'full_liquid',
      initialBalance: 25_000_000,
    });

    // Create account without initial balance
    await store.getState().createAccount({
      id: 'acc-new-empty',
      name: 'Jago Pocket',
      tier: 'full_liquid',
    });

    const { accounts, snapshots } = store.getState().data;
    const summary = computeWealthSummary(accounts, snapshots, '2026-12-22');
    const fullLiquidIds = summary.byTier.full_liquid.accounts.map((v) => v.account.id);
    const overviewTopIds = summary.byTier.full_liquid.topAccounts.map((v) => v.account.id);

    // Both appear immediately in Wealth tier list (and BulkUpdateDrawer)
    expect(fullLiquidIds).toContain('acc-new-funded');
    expect(fullLiquidIds).toContain('acc-new-empty');
    // Funded account appears in Overview top-3 (first by balance)
    expect(overviewTopIds[0]).toBe('acc-new-funded');
    expect(overviewTopIds).toContain('acc-new-empty');

    // Persisted straight to the connected local file
    const disk = mock.getDiskData();
    expect(disk.accounts.map((a) => a.id)).toEqual(
      expect.arrayContaining(['acc-new-funded', 'acc-new-empty']),
    );
    expect(
      disk.snapshots.some(
        (s) => s.accountId === 'acc-new-funded' && s.balance === 25_000_000,
      ),
    ).toBe(true);
    expect(store.getState().isDirty).toBe(false);
  });

  it('supports creating files with a chosen currency and changing meta.currency without altering raw numbers', async () => {
    const kv = createMemoryKvStore();
    const store = createFinerraStore({
      kv,
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T14:00:00.000Z',
    });

    await store.getState().createNewFile('finance-data.json', 'EUR');
    expect(store.getState().data.meta.currency).toBe('EUR');

    await store.getState().createAccount({
      id: 'acc-eur',
      name: 'Main Checking',
      tier: 'full_liquid',
      initialBalance: 1250.5,
    });
    await store.getState().createSelfDebtItem({
      id: 'sd-eur',
      name: 'Phone',
      purchasePrice: 899.99,
      boughtDate: '2026-12-01',
      refreshDate: '2027-12-01',
    });

    const revBeforeSame = store.getState().data.meta.revision;
    await store.getState().setCurrency('EUR');
    expect(store.getState().data.meta.revision).toBe(revBeforeSame);

    await store.getState().setCurrency('USD');
    expect(store.getState().data.meta.currency).toBe('USD');
    expect(store.getState().data.meta.revision).toBe(revBeforeSame + 1);
    expect(store.getState().data.snapshots[0]?.balance).toBe(1250.5);
    expect(store.getState().data.selfDebtItems[0]?.purchasePrice).toBe(899.99);
    expect(store.getState().isDirty).toBe(true);
  });

  it('quickSave shows a quiet saved toast when connected and downloads JSON when in dirty fallback mode', async () => {
    const kv = createMemoryKvStore();
    const mock = createMockHandle(makeTestData(1), 'granted');
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => [mock.handle]),
      showSaveFilePicker: vi.fn(async () => mock.handle),
    };
    const downloadTrigger = vi.fn();

    const connectedStore = createFinerraStore({
      kv,
      host,
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T14:00:00.000Z',
      downloadTrigger,
    });

    // Returns false when no document is open
    expect(await connectedStore.getState().quickSave()).toBe(false);

    await connectedStore.getState().openLocalFile();
    connectedStore.getState().clearToasts();

    expect(await connectedStore.getState().quickSave()).toBe(true);
    expect(downloadTrigger).not.toHaveBeenCalled();
    expect(connectedStore.getState().toasts[0]?.message).toBe('Saved to finance-data.json');

    // Fallback dirty mode triggers JSON download and resets isDirty
    const fallbackDownload = vi.fn();
    const fallbackStore = createFinerraStore({
      kv: createMemoryKvStore(),
      today: () => '2026-12-22',
      nowIso: () => '2026-12-22T15:00:00.000Z',
      downloadTrigger: fallbackDownload,
    });

    await fallbackStore.getState().createNewFile('finance-data.json', 'IDR');
    await fallbackStore.getState().createAccount({
      id: 'acc-fb',
      name: 'Cash',
      tier: 'full_liquid',
      initialBalance: 1000,
    });
    expect(fallbackStore.getState().isDirty).toBe(true);
    fallbackStore.getState().clearToasts();

    expect(await fallbackStore.getState().quickSave()).toBe(true);
    expect(fallbackDownload).toHaveBeenCalledTimes(1);
    expect(fallbackStore.getState().isDirty).toBe(false);
    expect(fallbackStore.getState().toasts[0]?.message).toBe('Saved to finance-data.json');
  });
});
