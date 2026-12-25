import { describe, expect, it, vi } from 'vitest';
import { LANG_STORAGE_KEY, readStoredLanguage } from '../i18n';
import {
  clearFinansStorageKeys,
  deleteFinansCaches,
  isFinansCacheName,
  isFinansServiceWorkerScope,
  isFinansStorageKey,
  PRELOAD_RELOAD_STORAGE_KEY,
  recoverAppCache,
  registerPreloadErrorRecovery,
  resetFinansBrowserData,
  unregisterFinansServiceWorkers,
} from '../lib/recovery';
import { readStoredTheme, THEME_STORAGE_KEY } from '../lib/theme';
import {
  canSafelyReloadForDeployment,
  createFinansStore,
} from '../store/useFinansStore';
import {
  loadFallbackWorkingCopy,
  loadPreservedIncompatibleCopy,
  markFallbackDirty,
  PRESERVED_INCOMPATIBLE_COPY_KEY,
} from './fallback';
import {
  inspectPersistedHandleState,
  PRESERVED_FILE_HANDLE_KEY,
  type FileHandleLike,
  type FilePickerHost,
} from './fileSystem';
import { createMemoryKvStore, type KeyValueStore } from './kv';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  const clear = vi.fn(() => {
    map.clear();
  });
  return {
    get length() {
      return map.size;
    },
    key: vi.fn((index: number) => Array.from(map.keys())[index] ?? null),
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      map.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      map.delete(key);
    }),
    clear,
    dump: () => Object.fromEntries(map.entries()),
  };
}

function createFakeEventTarget() {
  const listeners = new Map<string, Set<EventListener>>();
  const reload = vi.fn();
  return {
    location: { reload },
    addEventListener: vi.fn((type: string, listener: EventListener) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(listener);
    }),
    removeEventListener: vi.fn((type: string, listener: EventListener) => {
      listeners.get(type)?.delete(listener);
    }),
    dispatch(type: string) {
      const event = {
        type,
        preventDefault: vi.fn(),
      } as unknown as Event;
      listeners.get(type)?.forEach((fn) => fn(event));
      return event;
    },
  };
}

describe('FINANS-scoped recovery & sibling-app isolation', () => {
  it('matches only FINANS storage keys, cache names, and SW scopes', () => {
    expect(isFinansStorageKey('finans-theme')).toBe(true);
    expect(isFinansStorageKey('finans-lang')).toBe(true);
    expect(isFinansStorageKey('finans-preload-reload')).toBe(true);
    expect(isFinansStorageKey('finans:fallback-working-copy:v1')).toBe(true);
    expect(isFinansStorageKey('gimme-theme')).toBe(false);
    expect(isFinansStorageKey('gimme-data')).toBe(false);
    expect(isFinansStorageKey('my-finans-note')).toBe(false);

    expect(isFinansCacheName('finans-web-precache-v2-https://ferianbagaskara.github.io/finans-web/')).toBe(true);
    expect(isFinansCacheName('workbox-precache-v2-https://ferianbagaskara.github.io/finans-web/')).toBe(true);
    expect(isFinansCacheName('finans-runtime')).toBe(true);
    expect(isFinansCacheName('gimme-cache-v1')).toBe(false);
    expect(isFinansCacheName('workbox-precache-v2-https://ferianbagaskara.github.io/gimme/')).toBe(false);

    const origin = 'https://ferianbagaskara.github.io';
    expect(isFinansServiceWorkerScope(`${origin}/finans-web/`, origin)).toBe(true);
    expect(isFinansServiceWorkerScope(`${origin}/finans-web`, origin)).toBe(true);
    expect(isFinansServiceWorkerScope(`${origin}/finans-web/sub/`, origin)).toBe(true);
    expect(isFinansServiceWorkerScope(`${origin}/gimme/`, origin)).toBe(false);
    expect(isFinansServiceWorkerScope(`${origin}/`, origin)).toBe(false);
    expect(isFinansServiceWorkerScope('https://other.example/finans-web/', origin)).toBe(false);
    expect(isFinansServiceWorkerScope(`${origin}/finans-web-beta/`, origin)).toBe(false);
  });

  it('keeps Gimme storage, caches, and SW untouched during recoverAppCache and resetFinansBrowserData', async () => {
    const origin = 'https://ferianbagaskara.github.io';
    const localStorage = createMemoryStorage({
      'finans-theme': 'dark',
      'finans-lang': 'id',
      'gimme-theme': 'light',
      'gimme-data': 'sibling-payload',
    });
    const sessionStorage = createMemoryStorage({
      'finans-preload-reload': 'build-1',
      'gimme-session': 'keep-gimme',
    });

    const finansSw = { scope: `${origin}/finans-web/`, unregister: vi.fn(async () => true) };
    const gimmeSw = { scope: `${origin}/gimme/`, unregister: vi.fn(async () => true) };
    const rootSw = { scope: `${origin}/`, unregister: vi.fn(async () => true) };
    const serviceWorker = {
      getRegistrations: vi.fn(async () => [finansSw, gimmeSw, rootSw]),
    };

    const cacheSet = new Set([
      'finans-web-precache-v2-https://ferianbagaskara.github.io/finans-web/',
      'workbox-precache-v2-https://ferianbagaskara.github.io/finans-web/',
      'gimme-cache-v1',
      'workbox-precache-v2-https://ferianbagaskara.github.io/gimme/',
    ]);
    const caches = {
      keys: vi.fn(async () => Array.from(cacheSet)),
      delete: vi.fn(async (name: string) => cacheSet.delete(name)),
    };

    const deleteIndexedDb = vi.fn(async () => {});

    // 1. Normal cache recovery preserves localStorage and IndexedDB
    await recoverAppCache({
      origin,
      serviceWorker,
      caches,
      sessionStorage,
      localStorage,
      deleteIndexedDb,
    });

    expect(finansSw.unregister).toHaveBeenCalledTimes(1);
    expect(gimmeSw.unregister).not.toHaveBeenCalled();
    expect(rootSw.unregister).not.toHaveBeenCalled();
    expect(Array.from(cacheSet)).toEqual([
      'gimme-cache-v1',
      'workbox-precache-v2-https://ferianbagaskara.github.io/gimme/',
    ]);
    expect(sessionStorage.clear).not.toHaveBeenCalled();
    expect(sessionStorage.dump()).toEqual({ 'gimme-session': 'keep-gimme' });
    expect(localStorage.dump()).toEqual({
      'finans-theme': 'dark',
      'finans-lang': 'id',
      'gimme-theme': 'light',
      'gimme-data': 'sibling-payload',
    });
    expect(deleteIndexedDb).not.toHaveBeenCalled();

    // 2. Explicit personal-data reset clears only FINANS localStorage and FINANS IndexedDB
    await resetFinansBrowserData({
      origin,
      serviceWorker,
      caches,
      sessionStorage,
      localStorage,
      deleteIndexedDb,
    });

    expect(localStorage.clear).not.toHaveBeenCalled();
    expect(localStorage.dump()).toEqual({
      'gimme-theme': 'light',
      'gimme-data': 'sibling-payload',
    });
    expect(deleteIndexedDb).toHaveBeenCalledTimes(1);
    expect(gimmeSw.unregister).not.toHaveBeenCalled();
  });

  it('helper functions return only removed/unregistered/deleted FINANS entries', async () => {
    const store = createMemoryStorage({
      'finans-a': '1',
      'finans:b': '2',
      'gimme-c': '3',
    });
    expect(clearFinansStorageKeys(store)).toEqual(['finans-a', 'finans:b']);
    expect(store.dump()).toEqual({ 'gimme-c': '3' });

    const unregistered = await unregisterFinansServiceWorkers(
      {
        getRegistrations: async () => [
          { scope: 'https://example.github.io/finans-web/', unregister: async () => true },
          { scope: 'https://example.github.io/gimme/', unregister: async () => true },
        ],
      },
      'https://example.github.io',
    );
    expect(unregistered).toEqual(['https://example.github.io/finans-web/']);

    const deleted = await deleteFinansCaches({
      keys: async () => ['finans-web-v1', 'gimme-v1'],
      delete: async () => true,
    });
    expect(deleted).toEqual(['finans-web-v1']);
  });
});

describe('defensive boot hydration', () => {
  it('clears only corrupted theme/lang localStorage keys and falls back safely', () => {
    const storage = createMemoryStorage();
    storage.setItem(THEME_STORAGE_KEY, 'neon-purple');
    storage.setItem(LANG_STORAGE_KEY, 'fr');
    storage.setItem('gimme-theme', 'keep-me');

    expect(readStoredTheme(storage)).toBe('light');
    expect(storage.removeItem).toHaveBeenCalledWith(THEME_STORAGE_KEY);
    expect(readStoredLanguage(storage)).toBe('en');
    expect(storage.removeItem).toHaveBeenCalledWith(LANG_STORAGE_KEY);
    expect(storage.getItem('gimme-theme')).toBe('keep-me');

    const throwingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: vi.fn(),
    };
    expect(readStoredTheme(throwingStorage)).toBe('light');
    expect(readStoredLanguage(throwingStorage)).toBe('en');
  });

  it('preserves incompatible fallback working copy for export and surfaces it on Connection Gate', async () => {
    const kv = createMemoryKvStore();
    const badRecord = {
      data: { schemaVersion: 99, accounts: 'bad', balanceNote: 'preserve-me' },
      isDirty: true,
      fileName: 'finance-data.json',
    };
    await kv.set('finans:fallback-working-copy:v1', badRecord);
    await kv.set('other:key', 'preserve');

    const onCorrupted = vi.fn();
    expect(await loadFallbackWorkingCopy(kv, { onCorrupted })).toBeNull();
    expect(onCorrupted).toHaveBeenCalledTimes(1);
    expect(await kv.get('finans:fallback-working-copy:v1')).toBeUndefined();
    expect(await kv.get('other:key')).toBe('preserve');

    const preserved = await loadPreservedIncompatibleCopy(kv);
    expect(preserved?.reason).toBe('schema_incompatible');
    expect(preserved?.rawRecord).toEqual(badRecord);

    const downloadTrigger = vi.fn();
    const store = createFinansStore({ kv, downloadTrigger });
    await store.getState().hydrateStorage();

    const state = store.getState();
    expect(state.isHydrated).toBe(true);
    expect(state.isDocumentOpen).toBe(false);
    expect(state.recentFile).toBeNull();
    expect(state.bootNotice).toBeTruthy();
    expect(state.preservedIncompatibleData?.rawRecord).toEqual(badRecord);

    const exported = store.getState().exportPreservedIncompatibleData();
    expect(exported).not.toBeNull();
    expect(exported?.filename).toBe('finans-preserved-data.json');
    expect(exported?.content).toContain('preserve-me');
    expect(downloadTrigger).toHaveBeenCalledTimes(1);

    await store.getState().discardPreservedIncompatibleData();
    expect(store.getState().preservedIncompatibleData).toBeNull();
    expect(await kv.get(PRESERVED_INCOMPATIBLE_COPY_KEY)).toBeUndefined();
  });

  it('does not delete fallback working copy when preservation write fails', async () => {
    const map = new Map<string, unknown>([
      ['finans:fallback-working-copy:v1', 'not-even-an-object'],
    ]);
    const failingSetKv: KeyValueStore = {
      get: vi.fn(async (key: string) => map.get(key) as never),
      set: vi.fn(async () => {
        throw new Error('QuotaExceededError');
      }),
      del: vi.fn(async (key: string) => {
        map.delete(key);
      }),
    };

    const onCorrupted = vi.fn();
    expect(await loadFallbackWorkingCopy(failingSetKv, { onCorrupted })).toBeNull();
    expect(onCorrupted).toHaveBeenCalledTimes(1);
    expect(failingSetKv.del).not.toHaveBeenCalled();
    expect(map.get('finans:fallback-working-copy:v1')).toBe('not-even-an-object');
  });

  it('hydrates legacy schemaVersion 1 working copy missing meta.currency with IDR default', async () => {
    const kv = createMemoryKvStore();
    await kv.set('finans:fallback-working-copy:v1', {
      data: {
        schemaVersion: 1,
        meta: { revision: 3, updatedAt: '2026-01-10T00:00:00.000Z' },
        accounts: [],
        snapshots: [],
        selfDebtItems: [],
      },
      isDirty: false,
      fileName: 'legacy-finance-data.json',
      lastSavedAt: '2026-01-10T00:00:00.000Z',
    });

    const onCorrupted = vi.fn();
    const loaded = await loadFallbackWorkingCopy(kv, { onCorrupted });
    expect(onCorrupted).not.toHaveBeenCalled();
    expect(loaded).not.toBeNull();
    expect(loaded?.data.meta.currency).toBe('IDR');
  });

  it('preserves valid file handle on permission loss and preserves corrupt non-handle entries', async () => {
    const kv = createMemoryKvStore();
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(),
      showSaveFilePicker: vi.fn(),
    };

    // Case 1: Invalid non-handle object is preserved before removal
    await kv.set('finans:file-handle:v1', { name: 'broken.json' });
    await kv.set('finans:file-handle-meta:v1', {
      fileName: 'broken.json',
      lastOpenedAt: '2026-01-01T00:00:00.000Z',
    });

    const onCorrupted = vi.fn();
    expect(await inspectPersistedHandleState(kv, { onCorrupted })).toEqual({
      status: 'none',
    });
    expect(onCorrupted).toHaveBeenCalledTimes(1);
    expect(await kv.get('finans:file-handle:v1')).toBeUndefined();
    expect(await kv.get(PRESERVED_FILE_HANDLE_KEY)).toMatchObject({
      rawRecord: { name: 'broken.json' },
    });

    // Case 2: Valid handle throwing inside queryPermission (permission loss) is NOT deleted
    const throwingHandle: FileHandleLike = {
      kind: 'file',
      name: 'finance-data.json',
      getFile: vi.fn(),
      createWritable: vi.fn(),
      queryPermission: vi.fn(async () => {
        throw new Error('InvalidStateError');
      }),
    };
    await kv.set('finans:file-handle:v1', throwingHandle);

    const store = createFinansStore({ kv, host });
    await store.getState().hydrateStorage();

    expect(store.getState().isHydrated).toBe(true);
    expect(store.getState().isDocumentOpen).toBe(false);
    expect(store.getState().fileConnectionStatus).toBe('needs_permission');
    expect(store.getState().fileHandle).toBe(throwingHandle);
    expect(store.getState().recentFile).toMatchObject({
      source: 'file_handle',
      fileName: 'finance-data.json',
    });
    expect(await kv.get('finans:file-handle:v1')).toBe(throwingHandle);
  });

  it('surfaces dirty fallback working copy instead of masking it with a persisted file handle', async () => {
    const kv = createMemoryKvStore();
    const handle: FileHandleLike = {
      kind: 'file',
      name: 'finance-data.json',
      getFile: vi.fn(),
      createWritable: vi.fn(),
      queryPermission: vi.fn(async () => 'prompt' as const),
    };
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(),
      showSaveFilePicker: vi.fn(),
    };
    await kv.set('finans:file-handle:v1', handle);
    await markFallbackDirty(
      {
        schemaVersion: 1,
        meta: { revision: 5, updatedAt: '2026-12-24T10:00:00.000Z', currency: 'IDR' },
        accounts: [{ id: 'acc-1', name: 'Pending Edit Bank', tier: 'full_liquid' }],
        snapshots: [],
        selfDebtItems: [],
      },
      { fileName: 'finance-data.json', kv, nowIso: '2026-12-24T10:05:00.000Z' },
    );

    const store = createFinansStore({ kv, host });
    await store.getState().hydrateStorage();

    expect(store.getState().fileHandle).toBe(handle);
    expect(store.getState().isDirty).toBe(true);
    expect(store.getState().recentFile).toEqual({
      source: 'fallback_copy',
      fileName: 'finance-data.json',
      lastOpenedAt: '2026-12-24T10:05:00.000Z',
      isDirty: true,
    });
    expect(store.getState().data.accounts[0]?.name).toBe('Pending Edit Bank');
  });

  it('catches throwing kv.get during hydrateStorage and lands safely on Connection Gate', async () => {
    const throwingKv: KeyValueStore = {
      get: vi.fn(async () => {
        throw new Error('IndexedDB blocked');
      }),
      set: vi.fn(async () => {}),
      del: vi.fn(async () => {}),
    };

    const store = createFinansStore({ kv: throwingKv });
    await store.getState().hydrateStorage();

    expect(store.getState().isHydrated).toBe(true);
    expect(store.getState().isDocumentOpen).toBe(false);
    expect(store.getState().recentFile).toBeNull();
    expect(store.getState().bootNotice).toBeTruthy();
  });
});

describe('registerPreloadErrorRecovery', () => {
  it('reloads at most once per buildId and allows retry for a new buildId', () => {
    const target = createFakeEventTarget();
    const storage = createMemoryStorage();
    const unsubBuild1 = registerPreloadErrorRecovery({
      target,
      storage,
      buildId: 'build-1',
    });

    const firstEvent = target.dispatch('vite:preloadError');
    expect(firstEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(storage.setItem).toHaveBeenCalledWith(PRELOAD_RELOAD_STORAGE_KEY, 'build-1');
    expect(target.location.reload).toHaveBeenCalledTimes(1);

    // Second failure for same buildId must not loop
    const secondEvent = target.dispatch('vite:preloadError');
    expect(secondEvent.preventDefault).not.toHaveBeenCalled();
    expect(target.location.reload).toHaveBeenCalledTimes(1);
    unsubBuild1();

    // New deployment buildId gets its own single retry
    const unsubBuild2 = registerPreloadErrorRecovery({
      target,
      storage,
      buildId: 'build-2',
    });
    const thirdEvent = target.dispatch('vite:preloadError');
    expect(thirdEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(storage.setItem).toHaveBeenCalledWith(PRELOAD_RELOAD_STORAGE_KEY, 'build-2');
    expect(target.location.reload).toHaveBeenCalledTimes(2);
    unsubBuild2();
  });

  it('does not reload when sessionStorage throws', () => {
    const target = createFakeEventTarget();
    const blockedStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: vi.fn(),
    };
    const unsub = registerPreloadErrorRecovery({
      target,
      storage: blockedStorage,
      buildId: 'build-1',
    });

    const event = target.dispatch('vite:preloadError');
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(target.location.reload).not.toHaveBeenCalled();
    unsub();
  });

  it('blocks automatic reload when pending changes are not safely recoverable', () => {
    expect(
      canSafelyReloadForDeployment(
        { isSaving: false, isDirty: false, hasUnpersistedEdits: false, conflict: null },
        true,
      ),
    ).toBe(true);
    expect(
      canSafelyReloadForDeployment(
        { isSaving: false, isDirty: true, hasUnpersistedEdits: false, conflict: null },
        true,
      ),
    ).toBe(true);
    expect(
      canSafelyReloadForDeployment(
        { isSaving: true, isDirty: false, hasUnpersistedEdits: false, conflict: null },
        true,
      ),
    ).toBe(false);
    expect(
      canSafelyReloadForDeployment(
        { isSaving: false, isDirty: false, hasUnpersistedEdits: true, conflict: null },
        true,
      ),
    ).toBe(false);
    expect(
      canSafelyReloadForDeployment(
        {
          isSaving: false,
          isDirty: true,
          hasUnpersistedEdits: false,
          conflict: {
            reason: 'newer_revision',
            expectedMeta: { revision: 1, updatedAt: '2026-12-24T00:00:00.000Z' },
            diskMeta: { revision: 2, updatedAt: '2026-12-24T01:00:00.000Z' },
            detectedAt: '2026-12-24T01:01:00.000Z',
          },
        },
        true,
      ),
    ).toBe(false);
    expect(
      canSafelyReloadForDeployment(
        { isSaving: false, isDirty: true, hasUnpersistedEdits: false, conflict: null },
        false,
      ),
    ).toBe(false);

    const target = createFakeEventTarget();
    const storage = createMemoryStorage();
    const unsub = registerPreloadErrorRecovery({
      target,
      storage,
      buildId: 'build-1',
      canSafelyReload: () => false,
    });

    const event = target.dispatch('vite:preloadError');
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(target.location.reload).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    unsub();
  });
});
