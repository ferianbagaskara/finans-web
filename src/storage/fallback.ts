import {
  MAX_FINANS_FILE_BYTES,
  parseFinansData,
  parseUntrustedFinansJson,
  safeParseFinansData,
} from '../engine/schema';
import type { FinansData } from '../engine/types';
import type { MetaSnapshot } from './conflictGuard';
import { downloadFinansJsonBackup, type BlobDownloadTrigger } from './csvExport';
import { DEFAULT_FINANS_FILENAME } from './fileSystem';
import { getDefaultKvStore, type KeyValueStore } from './kv';

const FALLBACK_WORKING_COPY_KEY = 'finans:fallback-working-copy:v1';

export interface FallbackWorkingCopy {
  data: FinansData;
  isDirty: boolean;
  fileName: string;
  lastSavedAt: string;
  lastExportedMeta: MetaSnapshot | null;
}

export interface BeforeUnloadEventLike {
  preventDefault(): void;
  returnValue?: unknown;
}

export async function loadFallbackWorkingCopy(
  kv: KeyValueStore = getDefaultKvStore(),
  options?: { onCorrupted?: () => void },
): Promise<FallbackWorkingCopy | null> {
  let record: Partial<FallbackWorkingCopy> | undefined;
  try {
    record = await kv.get<Partial<FallbackWorkingCopy>>(FALLBACK_WORKING_COPY_KEY);
  } catch {
    options?.onCorrupted?.();
    return null;
  }

  if (record === undefined || record === null) {
    return null;
  }

  if (typeof record !== 'object' || !('data' in record)) {
    await kv.del(FALLBACK_WORKING_COPY_KEY).catch(() => {});
    options?.onCorrupted?.();
    return null;
  }

  const parsed = safeParseFinansData(record.data);
  if (!parsed.success) {
    await kv.del(FALLBACK_WORKING_COPY_KEY).catch(() => {});
    options?.onCorrupted?.();
    return null;
  }

  const data = parsed.data as FinansData;
  const lastExportedMeta =
    record.lastExportedMeta &&
    typeof record.lastExportedMeta.revision === 'number' &&
    typeof record.lastExportedMeta.updatedAt === 'string'
      ? {
          revision: record.lastExportedMeta.revision,
          updatedAt: record.lastExportedMeta.updatedAt,
        }
      : null;

  return {
    data,
    isDirty: Boolean(record.isDirty),
    fileName:
      typeof record.fileName === 'string' && record.fileName.length > 0
        ? record.fileName
        : DEFAULT_FINANS_FILENAME,
    lastSavedAt:
      typeof record.lastSavedAt === 'string' && record.lastSavedAt.length > 0
        ? record.lastSavedAt
        : data.meta.updatedAt,
    lastExportedMeta,
  };
}

async function saveFallbackWorkingCopy(
  params: {
    data: FinansData;
    isDirty: boolean;
    fileName?: string;
    lastExportedMeta?: MetaSnapshot | null;
    nowIso?: string;
  },
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<FallbackWorkingCopy> {
  const validated = parseFinansData(params.data);
  const record: FallbackWorkingCopy = {
    data: validated,
    isDirty: params.isDirty,
    fileName: params.fileName ?? DEFAULT_FINANS_FILENAME,
    lastSavedAt: params.nowIso ?? new Date().toISOString(),
    lastExportedMeta: params.lastExportedMeta ?? null,
  };
  await kv.set(FALLBACK_WORKING_COPY_KEY, record);
  return record;
}

export async function markFallbackDirty(
  data: FinansData,
  options?: {
    fileName?: string;
    lastExportedMeta?: MetaSnapshot | null;
    nowIso?: string;
    kv?: KeyValueStore;
  },
): Promise<FallbackWorkingCopy> {
  return saveFallbackWorkingCopy(
    {
      data,
      isDirty: true,
      fileName: options?.fileName,
      lastExportedMeta: options?.lastExportedMeta,
      nowIso: options?.nowIso,
    },
    options?.kv,
  );
}

export async function markFallbackExported(
  data: FinansData,
  options?: {
    fileName?: string;
    nowIso?: string;
    kv?: KeyValueStore;
  },
): Promise<FallbackWorkingCopy> {
  const validated = parseFinansData(data);
  return saveFallbackWorkingCopy(
    {
      data: validated,
      isDirty: false,
      fileName: options?.fileName,
      lastExportedMeta: {
        revision: validated.meta.revision,
        updatedAt: validated.meta.updatedAt,
      },
      nowIso: options?.nowIso,
    },
    options?.kv,
  );
}

export async function clearFallbackWorkingCopy(
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<void> {
  await kv.del(FALLBACK_WORKING_COPY_KEY);
}

/**
 * Parses and validates imported JSON text, persisting it as a clean fallback
 * working copy in IndexedDB (preserving unknown fields).
 */
export async function importFinansJsonText(
  rawJson: string,
  options?: {
    fileName?: string;
    nowIso?: string;
    kv?: KeyValueStore;
  },
): Promise<FallbackWorkingCopy> {
  const data = parseUntrustedFinansJson(rawJson, options?.fileName);
  return markFallbackExported(data, {
    fileName: options?.fileName ?? DEFAULT_FINANS_FILENAME,
    nowIso: options?.nowIso,
    kv: options?.kv,
  });
}

export async function importFinansJsonFile(
  file: Pick<File, 'text' | 'name'> & { size?: number },
  options?: {
    nowIso?: string;
    kv?: KeyValueStore;
  },
): Promise<FallbackWorkingCopy> {
  if (typeof file.size === 'number' && file.size > MAX_FINANS_FILE_BYTES) {
    throw new Error('File is too large (maximum size is 10 MB).');
  }
  const text = await file.text();
  return importFinansJsonText(text, {
    fileName: file.name || DEFAULT_FINANS_FILENAME,
    nowIso: options?.nowIso,
    kv: options?.kv,
  });
}

/**
 * Downloads an updated `finance-data.json` copy in universal fallback mode
 * and marks the IndexedDB working copy as clean/exported.
 */
export async function exportFinansJsonFallback(
  data: FinansData,
  options?: {
    fileName?: string;
    nowIso?: string;
    kv?: KeyValueStore;
    downloadTrigger?: BlobDownloadTrigger;
  },
): Promise<{
  blob: Blob;
  fileName: string;
  content: string;
  workingCopy: FallbackWorkingCopy;
}> {
  const targetName = options?.fileName ?? DEFAULT_FINANS_FILENAME;
  const downloadResult = downloadFinansJsonBackup(data, {
    filename: targetName,
    downloadTrigger: options?.downloadTrigger,
  });

  const workingCopy = await markFallbackExported(data, {
    fileName: downloadResult.filename,
    nowIso: options?.nowIso,
    kv: options?.kv,
  });

  return {
    blob: downloadResult.blob,
    fileName: downloadResult.filename,
    content: downloadResult.content,
    workingCopy,
  };
}

/**
 * Creates a `beforeunload` handler that prompts users before closing the tab
 * strictly when `isDirtyGetter()` returns `true`.
 */
export function createBeforeUnloadHandler(
  isDirtyGetter: () => boolean,
): (event: BeforeUnloadEventLike) => string | undefined {
  return (event: BeforeUnloadEventLike) => {
    if (!isDirtyGetter()) {
      return undefined;
    }
    event.preventDefault();
    event.returnValue = '';
    return '';
  };
}

/**
 * Registers the unsaved-changes `beforeunload` guard on `window` (or custom target).
 * Returns an unsubscribe callback.
 */
export function registerBeforeUnloadGuard(
  isDirtyGetter: () => boolean,
  target?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> | null,
): () => void {
  const eventTarget =
    target !== undefined ? target : typeof window !== 'undefined' ? window : null;

  if (!eventTarget) {
    return () => {};
  }

  const handler = createBeforeUnloadHandler(isDirtyGetter) as EventListener;
  eventTarget.addEventListener('beforeunload', handler);
  return () => {
    eventTarget.removeEventListener('beforeunload', handler);
  };
}
