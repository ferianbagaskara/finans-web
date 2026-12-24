export const PRELOAD_RELOAD_STORAGE_KEY = 'finans-preload-reload';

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

const IDB_DATABASE_NAME = 'finans-local-db';
const IDB_DELETE_TIMEOUT_MS = 1_500;

function getDefaultSessionStorage(): PreloadReloadStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Registers a guarded one-time reload handler for Vite dynamic chunk preload failures
 * (`vite:preloadError`), preventing blank screens after new deployments while ensuring
 * `sessionStorage` guards against infinite reload loops.
 */
export function registerPreloadErrorRecovery(
  target?: PreloadErrorEventTarget | null,
  storage?: PreloadReloadStorageLike | null,
): () => void {
  const eventTarget =
    target !== undefined
      ? target
      : typeof window !== 'undefined'
        ? (window as unknown as PreloadErrorEventTarget)
        : null;

  if (!eventTarget) {
    return () => {};
  }

  const resolveStorage = () =>
    storage !== undefined ? storage : getDefaultSessionStorage();

  const handler: EventListener = (event) => {
    const store = resolveStorage();
    if (!store) {
      return;
    }

    let alreadyReloaded = false;
    try {
      alreadyReloaded = store.getItem(PRELOAD_RELOAD_STORAGE_KEY) === '1';
    } catch {
      // Do not reload when sessionStorage is blocked to prevent infinite loops.
      return;
    }

    if (alreadyReloaded) {
      return;
    }

    try {
      store.setItem(PRELOAD_RELOAD_STORAGE_KEY, '1');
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

function deleteFinansIndexedDb(): Promise<void> {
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
 * Unregisters all Service Workers, clears Cache Storage, `localStorage`,
 * `sessionStorage`, and the FINANS IndexedDB database, then reloads the page.
 * Never affects any `finance-data.json` file saved on disk.
 */
export async function resetBrowserCacheAndReload(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.getRegistrations) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.allSettled(registrations.map((reg) => reg.unregister()));
    } catch {
      // Continue clearing remaining browser state.
    }
  }

  if (typeof window !== 'undefined' && 'caches' in window && window.caches?.keys) {
    try {
      const keys = await window.caches.keys();
      await Promise.allSettled(keys.map((key) => window.caches.delete(key)));
    } catch {
      // Continue clearing remaining browser state.
    }
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore storage access errors.
    }
    try {
      window.sessionStorage.clear();
    } catch {
      // Ignore storage access errors.
    }
  }

  await deleteFinansIndexedDb();

  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}
