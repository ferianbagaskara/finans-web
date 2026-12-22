import { describe, expect, it, vi } from 'vitest';
import { createSampleFinansData } from '../engine/schema';
import {
  clearFallbackWorkingCopy,
  createBeforeUnloadHandler,
  exportFinansJsonFallback,
  importFinansJsonFile,
  importFinansJsonText,
  loadFallbackWorkingCopy,
  markFallbackDirty,
  registerBeforeUnloadGuard,
} from './fallback';
import { createMemoryKvStore } from './kv';

describe('fallback adapter', () => {
  it('imports JSON text/file, validates schemaVersion 1, and preserves unknown fields', async () => {
    const kv = createMemoryKvStore();
    const raw = createSampleFinansData('2026-12-22');
    const extended = {
      ...raw,
      extraRoot: { note: 'keep' },
      meta: { ...raw.meta, revision: 3, customMeta: true },
    };

    const imported = await importFinansJsonText(JSON.stringify(extended), {
      fileName: 'my-finans.json',
      nowIso: '2026-12-22T12:00:00.000Z',
      kv,
    });

    expect(imported.isDirty).toBe(false);
    expect(imported.fileName).toBe('my-finans.json');
    expect(imported.lastExportedMeta).toEqual({
      revision: 3,
      updatedAt: raw.meta.updatedAt,
    });
    expect(imported.data.extraRoot).toEqual({ note: 'keep' });
    expect(imported.data.meta.customMeta).toBe(true);

    const file = new File([JSON.stringify(extended)], 'mobile-backup.json', {
      type: 'application/json',
    });
    const importedFromFile = await importFinansJsonFile(file, {
      nowIso: '2026-12-22T12:05:00.000Z',
      kv,
    });
    expect(importedFromFile.fileName).toBe('mobile-backup.json');
    expect(importedFromFile.isDirty).toBe(false);
  });

  it('tracks dirty state across IndexedDB reloads and clears it on JSON export', async () => {
    const kv = createMemoryKvStore();
    const sample = createSampleFinansData('2026-12-22');

    await markFallbackDirty(sample, {
      fileName: 'finance-data.json',
      lastExportedMeta: { revision: 1, updatedAt: sample.meta.updatedAt },
      nowIso: '2026-12-22T13:00:00.000Z',
      kv,
    });

    const reloaded = await loadFallbackWorkingCopy(kv);
    expect(reloaded?.isDirty).toBe(true);
    expect(reloaded?.lastSavedAt).toBe('2026-12-22T13:00:00.000Z');

    const updatedData = {
      ...sample,
      meta: {
        ...sample.meta,
        revision: 2,
        updatedAt: '2026-12-22T13:10:00.000Z',
      },
    };

    let downloadedBlob: Blob | null = null;
    let downloadedName = '';
    const exported = await exportFinansJsonFallback(updatedData, {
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
