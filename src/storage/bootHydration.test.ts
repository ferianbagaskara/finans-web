import { describe, expect, it, vi } from 'vitest';
import { LANG_STORAGE_KEY, readStoredLanguage } from '../i18n';
import {
  PRELOAD_RELOAD_STORAGE_KEY,
  registerPreloadErrorRecovery,
} from '../lib/recovery';
import { readStoredTheme, THEME_STORAGE_KEY } from '../lib/theme';
import { createFinansStore } from '../store/useFinansStore';
import { loadFallbackWorkingCopy } from './fallback';
import {
  inspectPersistedHandleState,
  type FileHandleLike,
  type FilePickerHost,
} from './fileSystem';
import { createMemoryKvStore, type KeyValueStore } from './kv';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      map.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      map.delete(key);
    }),
    dump: () => map,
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

describe('defensive boot hydration', () => {
  it('clears only corrupted theme/lang localStorage keys and falls back safely', () => {
    const storage = createMemoryStorage();
    storage.setItem(THEME_STORAGE_KEY, 'neon-purple');
    storage.setItem(LANG_STORAGE_KEY, 'fr');
    storage.setItem('unrelated-key', 'keep-me');

    expect(readStoredTheme(storage)).toBe('light');
    expect(storage.removeItem).toHaveBeenCalledWith(THEME_STORAGE_KEY);
    expect(readStoredLanguage(storage)).toBe('en');
    expect(storage.removeItem).toHaveBeenCalledWith(LANG_STORAGE_KEY);
    expect(storage.getItem('unrelated-key')).toBe('keep-me');

    const throwingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: vi.fn(),
    };
    expect(readStoredTheme(throwingStorage)).toBe('light');
    expect(readStoredLanguage(throwingStorage)).toBe('en');
  });

  it('clears corrupted fallback working copy and falls back to Connection Gate with notice', async () => {
    const kv = createMemoryKvStore();
    await kv.set('finans:fallback-working-copy:v1', {
      data: { schemaVersion: 99, accounts: 'bad' },
      isDirty: true,
      fileName: 'finance-data.json',
    });
    await kv.set('other:key', 'preserve');

    const onCorrupted = vi.fn();
    expect(await loadFallbackWorkingCopy(kv, { onCorrupted })).toBeNull();
    expect(onCorrupted).toHaveBeenCalledTimes(1);
    expect(await kv.get('finans:fallback-working-copy:v1')).toBeUndefined();
    expect(await kv.get('other:key')).toBe('preserve');

    await kv.set('finans:fallback-working-copy:v1', 'not-even-an-object');
    const store = createFinansStore({ kv });
    await store.getState().hydrateStorage();

    const state = store.getState();
    expect(state.isHydrated).toBe(true);
    expect(state.isDocumentOpen).toBe(false);
    expect(state.recentFile).toBeNull();
    expect(state.bootNotice).toBeTruthy();
    expect(await kv.get('finans:fallback-working-copy:v1')).toBeUndefined();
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

  it('clears corrupted persisted file handle or throwing queryPermission without crashing', async () => {
    const kv = createMemoryKvStore();
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(),
      showSaveFilePicker: vi.fn(),
    };

    // Case 1: Invalid non-handle object in IndexedDB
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
    expect(await kv.get('finans:file-handle-meta:v1')).toBeUndefined();

    // Case 2: Handle throws inside queryPermission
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
    expect(store.getState().recentFile).toBeNull();
    expect(store.getState().bootNotice).toBeTruthy();
    expect(await kv.get('finans:file-handle:v1')).toBeUndefined();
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
  it('reloads once on vite:preloadError and prevents reload loops', () => {
    const target = createFakeEventTarget();
    const storage = createMemoryStorage();
    const unsub = registerPreloadErrorRecovery(target, storage);

    const firstEvent = target.dispatch('vite:preloadError');
    expect(firstEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(storage.setItem).toHaveBeenCalledWith(PRELOAD_RELOAD_STORAGE_KEY, '1');
    expect(target.location.reload).toHaveBeenCalledTimes(1);

    // Second failure after reload must not loop
    const secondEvent = target.dispatch('vite:preloadError');
    expect(secondEvent.preventDefault).not.toHaveBeenCalled();
    expect(target.location.reload).toHaveBeenCalledTimes(1);

    unsub();
    expect(target.removeEventListener).toHaveBeenCalledWith(
      'vite:preloadError',
      expect.any(Function),
    );
  });

  it('does not reload when sessionStorage throws', () => {
    const target = createFakeEventTarget();
    const blockedStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: vi.fn(),
    };
    const unsub = registerPreloadErrorRecovery(target, blockedStorage);

    const event = target.dispatch('vite:preloadError');
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(target.location.reload).not.toHaveBeenCalled();
    unsub();
  });
});
