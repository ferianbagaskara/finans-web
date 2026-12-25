export const PRELOAD_RELOAD_STORAGE_KEY = 'finerra-preload-reload';
export const FINERRA_BASE_PATH = '/finerra/';
export const FINERRA_STORAGE_KEY_PREFIXES = [
  'finerra-',
  'finerra:',
] as const;
export const IDB_DATABASE_NAME = 'finerra-local-db';

const IDB_DELETE_TIMEOUT_MS = 1_500;

export interface PreloadErrorEventTarget {
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
  location?: {
    reload: () => void;
  };
}

export interface PreloadReloadStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface PreloadErrorRecoveryOptions {
  target?: PreloadErrorEventTarget | null;
  storage?: PreloadReloadStorageLike | null;
  buildId?: string;
  canSafelyReload?: () => boolean;
}

export interface ScopedStorageLike {
  readonly length: number;
  key: (index: number) => string | null;
  removeItem: (key: string) => void;
}

export interface ServiceWorkerRegistrationLike {
  readonly scope: string;
  unregister: () => Promise<boolean>;
}

export interface ServiceWorkerContainerLike {
  getRegistrations: () => Promise<readonly ServiceWorkerRegistrationLike[]>;
}

export interface CacheStorageLike {
  keys: () => Promise<string[]>;
  delete: (cacheName: string) => Promise<boolean>;
}

export interface RecoveryDeps {
  origin?: string;
  basePath?: string;
  serviceWorker?: ServiceWorkerContainerLike | null;
  caches?: CacheStorageLike | null;
  sessionStorage?: ScopedStorageLike | null;
  localStorage?: ScopedStorageLike | null;
  deleteIndexedDb?: () => Promise<void>;
  reload?: () => void;
}

function normalizeBasePath(basePath: string = FINERRA_BASE_PATH): string {
  const withLeading = basePath.startsWith('/') ? basePath : `/${basePath}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function resolveDefaultBuildId(): string {
  try {
    return typeof __FINERRA_BUILD_ID__ === 'string' && __FINERRA_BUILD_ID__.length > 0
      ? __FINERRA_BUILD_ID__
      : 'dev';
  } catch {
    return 'dev';
  }
}

function getDefaultSessionStorage(): PreloadReloadStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function getDefaultScopedStorage(kind: 'localStorage' | 'sessionStorage'): ScopedStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window[kind];
  } catch {
    return null;
  }
}

/**
 * Matches only keys owned by Finerra (`finerra-*` or `finerra:*`).
 * Sibling apps on the same GitHub Pages origin (e.g. Gimme) are never touched.
 */
export function isFinerraStorageKey(key: string): boolean {
  return FINERRA_STORAGE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/**
 * Matches only Cache Storage entries owned by Finerra (`finerra-*`, `/finerra/`,
 * or `finerra`). Sibling app caches on the same origin are preserved.
 */
export function isFinerraCacheName(
  cacheName: string,
  basePath: string = FINERRA_BASE_PATH,
): boolean {
  const normalizedBase = normalizeBasePath(basePath);
  const baseSegment = normalizedBase.replace(/^\/|\/$/g, '');
  return (
    cacheName.startsWith('finerra-') ||
    cacheName.includes(normalizedBase) ||
    (baseSegment.length > 0 && cacheName.includes(baseSegment))
  );
}

/**
 * Matches only Service Worker registrations scoped to Finerra's subpath on the same origin.
 */
export function isFinerraServiceWorkerScope(
  scope: string,
  origin?: string,
  basePath: string = FINERRA_BASE_PATH,
): boolean {
  const normalizedBase = normalizeBasePath(basePath);
  const normalizedNoSlash = normalizedBase.replace(/\/$/, '');
  const resolvedOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location?.origin : undefined);

  try {
    const parsed = new URL(scope, resolvedOrigin || 'http://localhost');
    if (resolvedOrigin && parsed.origin !== resolvedOrigin) {
      return false;
    }
    return (
      parsed.pathname === normalizedNoSlash ||
      parsed.pathname.startsWith(normalizedBase)
    );
  } catch {
    return false;
  }
}

/**
 * Removes only Finerra-owned keys from a Storage object without calling `.clear()`.
 */
export function clearFinerraStorageKeys(
  storage: ScopedStorageLike | null | undefined,
): string[] {
  if (!storage) {
    return [];
  }

  const keysToRemove: string[] = [];
  try {
    const total = storage.length;
    for (let i = 0; i < total; i += 1) {
      const key = storage.key(i);
      if (key !== null && isFinerraStorageKey(key)) {
        keysToRemove.push(key);
      }
    }
  } catch {
    return [];
  }

  const removed: string[] = [];
  for (const key of keysToRemove) {
    try {
      storage.removeItem(key);
      removed.push(key);
    } catch {
      // Continue removing remaining Finerra keys.
    }
  }
  return removed;
}

/**
 * Unregisters only Service Workers whose scope belongs to Finerra.
 */
export async function unregisterFinerraServiceWorkers(
  sw?: ServiceWorkerContainerLike | null,
  origin?: string,
  basePath: string = FINERRA_BASE_PATH,
): Promise<string[]> {
  const container =
    sw !== undefined
      ? sw
      : typeof navigator !== 'undefined' &&
          typeof navigator.serviceWorker?.getRegistrations === 'function'
        ? navigator.serviceWorker
        : null;

  if (!container) {
    return [];
  }

  const unregistered: string[] = [];
  try {
    const registrations = await container.getRegistrations();
    const targets = registrations.filter((reg) =>
      isFinerraServiceWorkerScope(reg.scope, origin, basePath),
    );
    const results = await Promise.allSettled(targets.map((reg) => reg.unregister()));
    results.forEach((result, idx) => {
      if (result.status === 'fulfilled' && result.value && targets[idx]) {
        unregistered.push(targets[idx]!.scope);
      }
    });
  } catch {
    // Ignore service worker API failures and continue recovery.
  }
  return unregistered;
}

/**
 * Deletes only Cache Storage buckets belonging to Finerra.
 */
export async function deleteFinerraCaches(
  cacheStorage?: CacheStorageLike | null,
  basePath: string = FINERRA_BASE_PATH,
): Promise<string[]> {
  const cachesApi =
    cacheStorage !== undefined
      ? cacheStorage
      : typeof window !== 'undefined' &&
          'caches' in window &&
          typeof window.caches?.keys === 'function'
        ? window.caches
        : null;

  if (!cachesApi) {
    return [];
  }

  const deleted: string[] = [];
  try {
    const keys = await cachesApi.keys();
    const targets = keys.filter((key) => isFinerraCacheName(key, basePath));
    const results = await Promise.allSettled(targets.map((key) => cachesApi.delete(key)));
    results.forEach((result, idx) => {
      if (result.status === 'fulfilled' && result.value && targets[idx]) {
        deleted.push(targets[idx]!);
      }
    });
  } catch {
    // Ignore cache API failures and continue recovery.
  }
  return deleted;
}

function deleteFinerraIndexedDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    const timer = setTimeout(finish, IDB_DELETE_TIMEOUT_MS);

    try {
      const request = indexedDB.deleteDatabase(IDB_DATABASE_NAME);
      const done = () => {
        clearTimeout(timer);
        finish();
      };
      request.onsuccess = done;
      request.onerror = done;
      request.onblocked = done;
    } catch {
      clearTimeout(timer);
      finish();
    }
  });
}

/**
 * Normal application-cache recovery: unregisters Finerra's scoped Service Worker,
 * deletes Finerra's Cache Storage buckets, and clears Finerra sessionStorage keys.
 * Preserves localStorage preferences, IndexedDB working copies, file handles,
 * incompatible preserved data, disk JSON files, and sibling apps on the same origin.
 */
export async function recoverAppCache(deps: RecoveryDeps = {}): Promise<void> {
  const basePath = deps.basePath ?? FINERRA_BASE_PATH;
  await unregisterFinerraServiceWorkers(deps.serviceWorker, deps.origin, basePath);
  await deleteFinerraCaches(deps.caches, basePath);
  const sessionStore =
    deps.sessionStorage !== undefined
      ? deps.sessionStorage
      : getDefaultScopedStorage('sessionStorage');
  clearFinerraStorageKeys(sessionStore);
}

/**
 * Performs Finerra-scoped application-cache recovery and reloads the page.
 */
export async function recoverAppCacheAndReload(deps: RecoveryDeps = {}): Promise<void> {
  await recoverAppCache(deps);
  if (deps.reload) {
    deps.reload();
  } else if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

/**
 * Explicit destructive Finerra browser-data reset: runs scoped cache recovery,
 * removes only Finerra `localStorage` keys, and deletes `finerra-local-db` IndexedDB.
 * Never affects disk `finance-data.json` files or sibling apps sharing this origin.
 */
export async function resetFinerraBrowserData(deps: RecoveryDeps = {}): Promise<void> {
  await recoverAppCache(deps);
  const localStore =
    deps.localStorage !== undefined
      ? deps.localStorage
      : getDefaultScopedStorage('localStorage');
  clearFinerraStorageKeys(localStore);
  if (deps.deleteIndexedDb) {
    await deps.deleteIndexedDb();
  } else {
    await deleteFinerraIndexedDb();
  }
}

/**
 * Performs explicit Finerra browser-data reset and reloads the page.
 */
export async function resetFinerraBrowserDataAndReload(
  deps: RecoveryDeps = {},
): Promise<void> {
  await resetFinerraBrowserData(deps);
  if (deps.reload) {
    deps.reload();
  } else if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

/**
 * Registers a guarded reload handler for Vite dynamic chunk preload failures
 * (`vite:preloadError`). Retries at most once per build ID per session, refuses
 * to reload when `sessionStorage` is blocked, and refuses to reload when pending
 * changes are not safely recoverable.
 */
export function registerPreloadErrorRecovery(
  options: PreloadErrorRecoveryOptions = {},
): () => void {
  const eventTarget =
    options.target !== undefined
      ? options.target
      : typeof window !== 'undefined'
        ? (window as unknown as PreloadErrorEventTarget)
        : null;

  if (!eventTarget) {
    return () => {};
  }

  const resolveStorage = () =>
    options.storage !== undefined ? options.storage : getDefaultSessionStorage();
  const buildId = options.buildId ?? resolveDefaultBuildId();

  const handler: EventListener = (event) => {
    if (options.canSafelyReload && !options.canSafelyReload()) {
      return;
    }

    const store = resolveStorage();
    if (!store) {
      return;
    }

    let lastReloadedBuildId: string | null = null;
    try {
      lastReloadedBuildId = store.getItem(PRELOAD_RELOAD_STORAGE_KEY);
    } catch {
      // Do not reload when sessionStorage is blocked to prevent infinite loops.
      return;
    }

    if (lastReloadedBuildId === buildId) {
      return;
    }

    try {
      store.setItem(PRELOAD_RELOAD_STORAGE_KEY, buildId);
    } catch {
      // Do not reload if the guard flag cannot be persisted.
      return;
    }

    if (typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    eventTarget.location?.reload();
  };

  eventTarget.addEventListener('vite:preloadError', handler);
  return () => {
    eventTarget.removeEventListener('vite:preloadError', handler);
  };
}
