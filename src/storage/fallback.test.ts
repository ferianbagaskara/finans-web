import { describe, expect, it, vi } from 'vitest';
import type { FinerraData } from '../engine/types';

function makeTestData(revision = 1, updatedAt = '2026-12-22T09:00:00.000Z'): FinerraData {
  return {
    schemaVersion: 1,
    meta: { revision, updatedAt, currency: 'IDR' },
    accounts: [{ id: 'acc-1', name: 'BCA Main', tier: 'full_liquid' }],
    snapshots: [{ id: 's-1', accountId: 'acc-1', date: '2026-12-22', balance: 15_000_000 }],
    selfDebtItems: [
      {
        id: 'sd-1',
        name: 'Laptop',
        purchasePrice: 12_000_000,
        boughtDate: '2026-06-01',
        refreshDate: '2027-06-01',
      },
    ],
  };
}
import {
  clearFallbackWorkingCopy,
  createBeforeUnloadHandler,
  exportFinerraJsonFallback,
  importFinerraJsonFile,
  importFinerraJsonText,
  loadFallbackWorkingCopy,
  markFallbackDirty,
  registerBeforeUnloadGuard,
} from './fallback';
import { createMemoryKvStore } from './kv';

describe('fallback adapter', () => {
  it('imports JSON text/file, validates schemaVersion 1, and preserves unknown fields', async () => {
    const kv = createMemoryKvStore();
    const raw = makeTestData();
    const extended = {
      ...raw,
      extraRoot: { note: 'keep' },
      meta: { ...raw.meta, revision: 3, customMeta: true },
    };

    const imported = await importFinerraJsonText(JSON.stringify(extended), {
      fileName: 'my-finerra.json',
      nowIso: '2026-12-22T12:00:00.000Z',
      kv,
    });

    expect(imported.isDirty).toBe(false);
    expect(imported.fileName).toBe('my-finerra.json');
    expect(imported.lastExportedMeta).toEqual({
      revision: 3,
      updatedAt: raw.meta.updatedAt,
    });
    expect(imported.data.extraRoot).toEqual({ note: 'keep' });
    expect(imported.data.meta.customMeta).toBe(true);

    const file = new File([JSON.stringify(extended)], 'mobile-backup.json', {
      type: 'application/json',
    });
    const importedFromFile = await importFinerraJsonFile(file, {
      nowIso: '2026-12-22T12:05:00.000Z',
      kv,
    });
    expect(importedFromFile.fileName).toBe('mobile-backup.json');
    expect(importedFromFile.isDirty).toBe(false);
  });

  it('rejects malformed JSON and unsupported schemaVersion on import', async () => {
    const kv = createMemoryKvStore();

    await expect(
      importFinerraJsonText('{not valid json', { kv }),
    ).rejects.toThrow(/Invalid JSON/i);

    await expect(
      importFinerraJsonFile(
        {
          name: 'oversized.json',
          size: 10 * 1024 * 1024 + 1,
          async text() {
            throw new Error('Should not read oversized file');
          },
        },
        { kv },
      ),
    ).rejects.toThrow(/too large/i);

    const badVersion = { ...makeTestData(), schemaVersion: 2 };
    await expect(
      importFinerraJsonText(JSON.stringify(badVersion), { kv }),
    ).rejects.toThrow();

    const badFile = new File([JSON.stringify(badVersion)], 'legacy.json', {
      type: 'application/json',
    });
    await expect(importFinerraJsonFile(badFile, { kv })).rejects.toThrow();
    expect(await loadFallbackWorkingCopy(kv)).toBeNull();
  });

  it('tracks dirty state across IndexedDB reloads and clears it on JSON export', async () => {
    const kv = createMemoryKvStore();
    const fixture = makeTestData();

    await markFallbackDirty(fixture, {
      fileName: 'finance-data.json',
      lastExportedMeta: { revision: 1, updatedAt: fixture.meta.updatedAt },
      nowIso: '2026-12-22T13:00:00.000Z',
      kv,
    });

    const reloaded = await loadFallbackWorkingCopy(kv);
    expect(reloaded?.isDirty).toBe(true);
    expect(reloaded?.lastSavedAt).toBe('2026-12-22T13:00:00.000Z');

    const updatedData = {
      ...fixture,
      meta: {
        ...fixture.meta,
        revision: 2,
        updatedAt: '2026-12-22T13:10:00.000Z',
      },
    };

    let downloadedBlob: Blob | null = null;
    let downloadedName = '';
    const exported = await exportFinerraJsonFallback(updatedData, {
      fileName: 'finance-data.json',
      nowIso: '2026-12-22T13:11:00.000Z',
      kv,
      downloadTrigger: (blob, filename) => {
        downloadedBlob = blob;
        downloadedName = filename;
      },
    });

    expect(downloadedName).toBe('finance-data.json');
    expect(downloadedBlob).toBeInstanceOf(Blob);
    expect(await downloadedBlob!.text()).toContain('"revision": 2');
    expect(exported.workingCopy.isDirty).toBe(false);
    expect(exported.workingCopy.lastExportedMeta).toEqual({
      revision: 2,
      updatedAt: '2026-12-22T13:10:00.000Z',
    });

    const afterExport = await loadFallbackWorkingCopy(kv);
    expect(afterExport?.isDirty).toBe(false);

    await clearFallbackWorkingCopy(kv);
    expect(await loadFallbackWorkingCopy(kv)).toBeNull();
  });

  it('triggers beforeunload warning strictly when dirty and unsubscribes cleanly', () => {
    let dirty = false;
    const handler = createBeforeUnloadHandler(() => dirty);

    const cleanEvent = { preventDefault: vi.fn(), returnValue: undefined as unknown };
    expect(handler(cleanEvent)).toBeUndefined();
    expect(cleanEvent.preventDefault).not.toHaveBeenCalled();

    dirty = true;
    const dirtyEvent = { preventDefault: vi.fn(), returnValue: undefined as unknown };
    expect(handler(dirtyEvent)).toBe('');
    expect(dirtyEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(dirtyEvent.returnValue).toBe('');

    const listeners = new Map<string, EventListener[]>();
    const fakeWindow = {
      addEventListener(type: string, listener: EventListener) {
        listeners.set(type, [...(listeners.get(type) ?? []), listener]);
      },
      removeEventListener(type: string, listener: EventListener) {
        listeners.set(
          type,
          (listeners.get(type) ?? []).filter((l) => l !== listener),
        );
      },
    };

    const unsubscribe = registerBeforeUnloadGuard(() => dirty, fakeWindow);
    expect(listeners.get('beforeunload')).toHaveLength(1);
    unsubscribe();
    expect(listeners.get('beforeunload')).toHaveLength(0);
  });
});
