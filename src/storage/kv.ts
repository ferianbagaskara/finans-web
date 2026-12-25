import { createStore, del as idbDel, get as idbGet, set as idbSet, type UseStore } from 'idb-keyval';

export interface KeyValueStore {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

/**
 * In-memory KeyValueStore implementation used in Vitest (Node environment)
 * and environments where IndexedDB is unavailable.
 */
export function createMemoryKvStore(): KeyValueStore {
  const map = new Map<string, unknown>();
  return {
    async get<T = unknown>(key: string): Promise<T | undefined> {
      return map.get(key) as T | undefined;
    },
    async set(key: string, value: unknown): Promise<void> {
      map.set(key, value);
    },
    async del(key: string): Promise<void> {
      map.delete(key);
    },
  };
}

let defaultKvStoreInstance: KeyValueStore | null = null;
let fallbackMemoryStore: KeyValueStore | null = null;
let idbStoreHandle: UseStore | null = null;
let idbFallbackTriggered = false;
let persistentKvOverrideForTest: boolean | null = null;

function resolveIdbStore(): UseStore | null {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  if (!idbStoreHandle) {
    idbStoreHandle = createStore('finerra-local-db', 'finerra-kv');
  }
  return idbStoreHandle;
}

function getFallbackMemoryStore(): KeyValueStore {
  if (!fallbackMemoryStore) {
    fallbackMemoryStore = createMemoryKvStore();
  }
  return fallbackMemoryStore;
}

/**
 * Returns `true` when Finerra's IndexedDB store is available and has not fallen back
 * to volatile in-memory storage. Used to gate automatic deployment reloads when edits
 * are pending.
 */
export function isPersistentKvAvailable(): boolean {
  if (persistentKvOverrideForTest !== null) {
    return persistentKvOverrideForTest;
  }
  return typeof indexedDB !== 'undefined' && !idbFallbackTriggered;
}

export function setPersistentKvAvailableForTest(value: boolean | null): void {
  persistentKvOverrideForTest = value;
}

/**
 * Returns the lazily initialized default KeyValueStore backed by IndexedDB
 * (`idb-keyval`), falling back to a singleton in-memory store when IndexedDB
 * is unavailable (e.g., Node/Vitest or restricted private browsing contexts).
 */
export function getDefaultKvStore(): KeyValueStore {
  if (!defaultKvStoreInstance) {
    defaultKvStoreInstance = {
      async get<T = unknown>(key: string): Promise<T | undefined> {
        const store = resolveIdbStore();
        if (!store) {
          return getFallbackMemoryStore().get<T>(key);
        }
        try {
          return await idbGet<T>(key, store);
        } catch {
          idbFallbackTriggered = true;
          return getFallbackMemoryStore().get<T>(key);
        }
      },
      async set(key: string, value: unknown): Promise<void> {
        const store = resolveIdbStore();
        if (!store) {
          return getFallbackMemoryStore().set(key, value);
        }
        try {
          return await idbSet(key, value, store);
        } catch {
          idbFallbackTriggered = true;
          return getFallbackMemoryStore().set(key, value);
        }
      },
      async del(key: string): Promise<void> {
        const store = resolveIdbStore();
        if (!store) {
          return getFallbackMemoryStore().del(key);
        }
        try {
          return await idbDel(key, store);
        } catch {
          idbFallbackTriggered = true;
          return getFallbackMemoryStore().del(key);
        }
      },
    };
  }
  return defaultKvStoreInstance;
}
