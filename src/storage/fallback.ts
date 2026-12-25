import {
  MAX_FINERRA_FILE_BYTES,
  parseFinerraData,
  parseUntrustedFinerraJson,
  safeParseFinerraData,
} from '../engine/schema';
import type { FinerraData } from '../engine/types';
import type { MetaSnapshot } from './conflictGuard';
import {
  downloadFinerraJsonBackup,
  triggerBlobDownload,
  type BlobDownloadTrigger,
} from './csvExport';
import { DEFAULT_FINERRA_FILENAME } from './fileSystem';
import { getDefaultKvStore, type KeyValueStore } from './kv';

const FALLBACK_WORKING_COPY_KEY = 'finerra:fallback-working-copy:v1';
export const PRESERVED_INCOMPATIBLE_COPY_KEY = 'finerra:preserved-incompatible-copy:v1';

export interface PreservedIncompatibleCopy {
  rawRecord: unknown;
  preservedAt: string;
  reason: 'invalid_envelope' | 'schema_incompatible';
}

export interface FallbackWorkingCopy {
  data: FinerraData;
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
    const preserved: PreservedIncompatibleCopy = {
      rawRecord: record,
      preservedAt: new Date().toISOString(),
      reason: 'invalid_envelope',
    };
    try {
      await kv.set(PRESERVED_INCOMPATIBLE_COPY_KEY, preserved);
      await kv.del(FALLBACK_WORKING_COPY_KEY).catch(() => {});
    } catch {
      // Do not delete the working copy if preserving the raw record failed.
    }
    options?.onCorrupted?.();
    return null;
  }

  const parsed = safeParseFinerraData(record.data);
  if (!parsed.success) {
    const preserved: PreservedIncompatibleCopy = {
      rawRecord: record,
      preservedAt: new Date().toISOString(),
      reason: 'schema_incompatible',
    };
    try {
      await kv.set(PRESERVED_INCOMPATIBLE_COPY_KEY, preserved);
      await kv.del(FALLBACK_WORKING_COPY_KEY).catch(() => {});
    } catch {
      // Do not delete the working copy if preserving the raw record failed.
    }
    options?.onCorrupted?.();
    return null;
  }

  const data = parsed.data as FinerraData;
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
        : DEFAULT_FINERRA_FILENAME,
    lastSavedAt:
      typeof record.lastSavedAt === 'string' && record.lastSavedAt.length > 0
        ? record.lastSavedAt
        : data.meta.updatedAt,
    lastExportedMeta,
  };
}

async function saveFallbackWorkingCopy(
  params: {
    data: FinerraData;
    isDirty: boolean;
    fileName?: string;
    lastExportedMeta?: MetaSnapshot | null;
    nowIso?: string;
  },
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<FallbackWorkingCopy> {
  const validated = parseFinerraData(params.data);
  const record: FallbackWorkingCopy = {
    data: validated,
    isDirty: params.isDirty,
    fileName: params.fileName ?? DEFAULT_FINERRA_FILENAME,
    lastSavedAt: params.nowIso ?? new Date().toISOString(),
    lastExportedMeta: params.lastExportedMeta ?? null,
  };
  await kv.set(FALLBACK_WORKING_COPY_KEY, record);
  return record;
}

export async function markFallbackDirty(
  data: FinerraData,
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
  data: FinerraData,
  options?: {
    fileName?: string;
    nowIso?: string;
    kv?: KeyValueStore;
  },
): Promise<FallbackWorkingCopy> {
  const validated = parseFinerraData(data);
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

export async function loadPreservedIncompatibleCopy(
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<PreservedIncompatibleCopy | null> {
  try {
    const stored = await kv.get<Partial<PreservedIncompatibleCopy>>(
      PRESERVED_INCOMPATIBLE_COPY_KEY,
    );
    if (!stored || typeof stored !== 'object' || !('rawRecord' in stored)) {
      return null;
    }
    const reason =
      stored.reason === 'invalid_envelope' || stored.reason === 'schema_incompatible'
        ? stored.reason
        : 'schema_incompatible';
    return {
      rawRecord: stored.rawRecord,
      preservedAt:
        typeof stored.preservedAt === 'string' && stored.preservedAt.length > 0
          ? stored.preservedAt
          : new Date().toISOString(),
      reason,
    };
  } catch {
    return null;
  }
}

export async function clearPreservedIncompatibleCopy(
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<void> {
  await kv.del(PRESERVED_INCOMPATIBLE_COPY_KEY);
}

export function exportPreservedIncompatibleCopy(
  preserved: PreservedIncompatibleCopy,
  options?: {
    filename?: string;
    downloadTrigger?: BlobDownloadTrigger;
  },
): { blob: Blob; filename: string; content: string } {
  const filename = options?.filename ?? 'finerra-preserved-data.json';
  let content: string;
  try {
    content = `${JSON.stringify(preserved, null, 2)}\n`;
  } catch {
    content = `${JSON.stringify(
      {
        preservedAt: preserved.preservedAt,
        reason: preserved.reason,
        rawRecord: String(preserved.rawRecord),
      },
      null,
      2,
    )}\n`;
  }
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const trigger = options?.downloadTrigger ?? triggerBlobDownload;
  trigger(blob, filename);
  return { blob, filename, content };
}

/**
 * Parses and validates imported JSON text, persisting it as a clean fallback
 * working copy in IndexedDB (preserving unknown fields).
 */
export async function importFinerraJsonText(
  rawJson: string,
  options?: {
    fileName?: string;
    nowIso?: string;
    kv?: KeyValueStore;
  },
): Promise<FallbackWorkingCopy> {
  const data = parseUntrustedFinerraJson(rawJson, options?.fileName);
  return markFallbackExported(data, {
    fileName: options?.fileName ?? DEFAULT_FINERRA_FILENAME,
    nowIso: options?.nowIso,
    kv: options?.kv,
  });
}

export async function importFinerraJsonFile(
  file: Pick<File, 'text' | 'name'> & { size?: number },
  options?: {
    nowIso?: string;
    kv?: KeyValueStore;
  },
): Promise<FallbackWorkingCopy> {
  if (typeof file.size === 'number' && file.size > MAX_FINERRA_FILE_BYTES) {
    throw new Error('File is too large (maximum size is 10 MB).');
  }
  const text = await file.text();
  return importFinerraJsonText(text, {
    fileName: file.name || DEFAULT_FINERRA_FILENAME,
    nowIso: options?.nowIso,
    kv: options?.kv,
  });
}

/**
 * Downloads an updated `finance-data.json` copy in universal fallback mode
 * and marks the IndexedDB working copy as clean/exported.
 */
export async function exportFinerraJsonFallback(
  data: FinerraData,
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
  const targetName = options?.fileName ?? DEFAULT_FINERRA_FILENAME;
  const downloadResult = downloadFinerraJsonBackup(data, {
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
