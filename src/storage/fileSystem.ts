import { ZodError } from 'zod';
import {
  MAX_FINERRA_FILE_BYTES,
  parseFinerraData,
  parseUntrustedFinerraJson,
} from '../engine/schema';
import type { FinerraData } from '../engine/types';
import { getTranslations, type Language } from '../i18n';
import { assertNoWriteConflict, type MetaSnapshot } from './conflictGuard';
import { getDefaultKvStore, type KeyValueStore } from './kv';

export type FilePermissionMode = 'read' | 'readwrite';
export type FilePermissionState = 'granted' | 'denied' | 'prompt';

export interface FilePermissionDescriptor {
  mode?: FilePermissionMode;
}

export interface WritableFileStreamLike {
  write(data: string | Blob | BufferSource): Promise<void>;
  close(): Promise<void>;
  abort?(reason?: unknown): Promise<void>;
}

export interface FileHandleLike {
  readonly kind: 'file';
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<WritableFileStreamLike>;
  queryPermission?(descriptor?: FilePermissionDescriptor): Promise<FilePermissionState>;
  requestPermission?(descriptor?: FilePermissionDescriptor): Promise<FilePermissionState>;
}

export interface FilePickerTypeOption {
  description?: string;
  accept: Record<string, string[]>;
}

export interface FilePickerHost {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    excludeAcceptAllOption?: boolean;
    types?: FilePickerTypeOption[];
  }) => Promise<FileHandleLike[]>;
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    excludeAcceptAllOption?: boolean;
    types?: FilePickerTypeOption[];
  }) => Promise<FileHandleLike>;
}

const FILE_HANDLE_STORAGE_KEY = 'finerra:file-handle:v1';
const FILE_HANDLE_META_STORAGE_KEY = 'finerra:file-handle-meta:v1';
export const PRESERVED_FILE_HANDLE_KEY = 'finerra:preserved-file-handle:v1';
export const DEFAULT_FINERRA_FILENAME = 'finance-data.json';

export interface PersistedFileHandleMeta {
  fileName: string;
  lastOpenedAt: string;
}

export interface DroppedDataTransferItemLike {
  kind?: string;
  getAsFile?: () => File | null;
  getAsFileSystemHandle?: () => Promise<FileHandleLike | { kind: string } | null>;
}

export type DroppedJsonInput =
  | { kind: 'handle'; handle: FileHandleLike }
  | { kind: 'file'; file: File };

const JSON_PICKER_TYPES: FilePickerTypeOption[] = [
  {
    description: 'Finerra JSON Data',
    accept: { 'application/json': ['.json'] },
  },
];

function resolvePickerHost(host?: FilePickerHost): FilePickerHost | null {
  if (host) return host;
  if (typeof window !== 'undefined') {
    return window as unknown as FilePickerHost;
  }
  return null;
}

export function isFileSystemAccessSupported(host?: FilePickerHost): boolean {
  const target = resolvePickerHost(host);
  return Boolean(
    target &&
      typeof target.showOpenFilePicker === 'function' &&
      typeof target.showSaveFilePicker === 'function',
  );
}

function isPickerAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function serializeFinerraData(data: FinerraData): string {
  const validated = parseFinerraData(data);
  return `${JSON.stringify(validated, null, 2)}\n`;
}

export async function savePersistedFileHandle(
  handle: FileHandleLike,
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<void> {
  await kv.set(FILE_HANDLE_STORAGE_KEY, handle);
}

function isValidFileHandleLike(value: unknown): value is FileHandleLike {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<FileHandleLike>;
  return (
    candidate.kind === 'file' &&
    typeof candidate.getFile === 'function' &&
    typeof candidate.createWritable === 'function'
  );
}

export async function loadPersistedFileHandle(
  kv: KeyValueStore = getDefaultKvStore(),
  options?: { onCorrupted?: () => void },
): Promise<FileHandleLike | null> {
  let stored: unknown;
  try {
    stored = await kv.get<unknown>(FILE_HANDLE_STORAGE_KEY);
  } catch {
    options?.onCorrupted?.();
    return null;
  }
  if (stored === undefined || stored === null) {
    return null;
  }
  if (!isValidFileHandleLike(stored)) {
    try {
      await kv.set(PRESERVED_FILE_HANDLE_KEY, {
        rawRecord: stored,
        preservedAt: new Date().toISOString(),
      });
      await kv.del(FILE_HANDLE_STORAGE_KEY).catch(() => {});
      await kv.del(FILE_HANDLE_META_STORAGE_KEY).catch(() => {});
    } catch {
      // Do not delete the stored entry if preserving it failed.
    }
    options?.onCorrupted?.();
    return null;
  }
  return stored;
}

export async function savePersistedFileHandleMeta(
  meta: PersistedFileHandleMeta,
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<void> {
  await kv.set(FILE_HANDLE_META_STORAGE_KEY, meta);
}

export async function loadPersistedFileHandleMeta(
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<PersistedFileHandleMeta | null> {
  let stored: Partial<PersistedFileHandleMeta> | undefined;
  try {
    stored = await kv.get<Partial<PersistedFileHandleMeta>>(FILE_HANDLE_META_STORAGE_KEY);
  } catch {
    return null;
  }
  if (stored === undefined || stored === null) {
    return null;
  }
  if (typeof stored.fileName !== 'string' || typeof stored.lastOpenedAt !== 'string') {
    await kv.del(FILE_HANDLE_META_STORAGE_KEY).catch(() => {});
    return null;
  }
  return {
    fileName: stored.fileName,
    lastOpenedAt: stored.lastOpenedAt,
  };
}

async function clearPersistedFileHandleMeta(
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<void> {
  await kv.del(FILE_HANDLE_META_STORAGE_KEY);
}

export async function clearPersistedFileHandle(
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<void> {
  await kv.del(FILE_HANDLE_STORAGE_KEY);
  await clearPersistedFileHandleMeta(kv);
}

async function queryFileHandlePermission(
  handle: FileHandleLike,
  mode: FilePermissionMode = 'readwrite',
): Promise<FilePermissionState> {
  if (typeof handle.queryPermission !== 'function') {
    return 'granted';
  }
  return handle.queryPermission({ mode });
}

export async function requestFileHandlePermission(
  handle: FileHandleLike,
  mode: FilePermissionMode = 'readwrite',
): Promise<FilePermissionState> {
  const current = await queryFileHandlePermission(handle, mode);
  if (current === 'granted') {
    return 'granted';
  }
  if (typeof handle.requestPermission !== 'function') {
    return current;
  }
  return handle.requestPermission({ mode });
}

export type PersistedHandleInspection =
  | { status: 'none' }
  | { status: 'ready'; handle: FileHandleLike }
  | { status: 'needs_permission'; handle: FileHandleLike; permission: 'prompt' | 'denied' };

/**
 * Inspects any persisted file handle without triggering a browser permission prompt.
 * Distinguishes ready handles from those needing one-click permission re-grant.
 */
export async function inspectPersistedHandleState(
  kv: KeyValueStore = getDefaultKvStore(),
  options?: { onCorrupted?: () => void },
): Promise<PersistedHandleInspection> {
  const handle = await loadPersistedFileHandle(kv, options);
  if (!handle) {
    return { status: 'none' };
  }

  let permission: FilePermissionState;
  try {
    permission = await queryFileHandlePermission(handle, 'readwrite');
  } catch {
    // Permission loss or transient InvalidStateError must not delete the saved handle.
    return {
      status: 'needs_permission',
      handle,
      permission: 'prompt',
    };
  }

  if (permission === 'granted') {
    return { status: 'ready', handle };
  }

  return {
    status: 'needs_permission',
    handle,
    permission,
  };
}

export async function readFinerraDataFromHandle(handle: FileHandleLike): Promise<{
  data: FinerraData;
  lastModified: number;
  fileName: string;
}> {
  const file = await handle.getFile();
  if (typeof file.size === 'number' && file.size > MAX_FINERRA_FILE_BYTES) {
    throw new Error('File is too large (maximum size is 10 MB).');
  }
  const rawText = await file.text();
  const fileName = file.name || handle.name;
  const data = parseUntrustedFinerraJson(rawText, fileName);
  return {
    data,
    lastModified: file.lastModified,
    fileName,
  };
}

/**
 * Safe read helper for window-focus checks: returns `null` if read permission
 * is not already granted, avoiding unexpected permission prompts.
 */
export async function readFinerraDataIfPermitted(handle: FileHandleLike): Promise<{
  data: FinerraData;
  lastModified: number;
  fileName: string;
} | null> {
  const permission = await queryFileHandlePermission(handle, 'read');
  if (permission !== 'granted') {
    return null;
  }
  return readFinerraDataFromHandle(handle);
}

/**
 * Validates and writes `data` cleanly using `createWritable()`.
 * Aborts the writable stream if writing or closing fails.
 */
export async function writeRawFinerraDataToHandle(
  handle: FileHandleLike,
  data: FinerraData,
): Promise<{ data: FinerraData; lastModified: number }> {
  const permission = await requestFileHandlePermission(handle, 'readwrite');
  if (permission !== 'granted') {
    throw new Error(`Read/write permission is required to save "${handle.name}".`);
  }

  const validated = parseFinerraData(data);
  const serialized = `${JSON.stringify(validated, null, 2)}\n`;

  const writable = await handle.createWritable();
  try {
    await writable.write(serialized);
    await writable.close();
  } catch (err) {
    if (typeof writable.abort === 'function') {
      await writable.abort(err).catch(() => {});
    }
    throw err;
  }

  const file = await handle.getFile();
  return {
    data: validated,
    lastModified: file.lastModified,
  };
}

/**
 * Performs a jitter-free metadata conflict check against on-disk `finance-data.json`
 * before opening `createWritable()`. Throws `SyncConflictError` without modifying
 * the file if external edits are detected.
 */
export async function writeFinerraDataWithConflictGuard(params: {
  handle: FileHandleLike;
  data: FinerraData;
  expectedMeta: MetaSnapshot | null;
  forceOverwrite?: boolean;
  jitterToleranceMs?: number;
}): Promise<{ data: FinerraData; lastModified: number }> {
  const permission = await requestFileHandlePermission(params.handle, 'readwrite');
  if (permission !== 'granted') {
    throw new Error(`Read/write permission is required to save "${params.handle.name}".`);
  }

  if (!params.forceOverwrite && params.expectedMeta !== null) {
    const disk = await readFinerraDataFromHandle(params.handle);
    assertNoWriteConflict(params.expectedMeta, disk.data, params.jitterToleranceMs);
  }

  return writeRawFinerraDataToHandle(params.handle, params.data);
}

export async function pickExistingFinerraFile(options?: {
  host?: FilePickerHost;
  kv?: KeyValueStore;
}): Promise<{
  handle: FileHandleLike;
  data: FinerraData;
  lastModified: number;
  fileName: string;
} | null> {
  const host = resolvePickerHost(options?.host);
  if (!host || typeof host.showOpenFilePicker !== 'function') {
    throw new Error('File System Access API is not supported in this browser.');
  }

  let handles: FileHandleLike[];
  try {
    handles = await host.showOpenFilePicker({
      multiple: false,
      types: JSON_PICKER_TYPES,
    });
  } catch (err) {
    if (isPickerAbortError(err)) {
      return null;
    }
    throw err;
  }

  const handle = handles[0];
  if (!handle) {
    return null;
  }

  const readResult = await readFinerraDataFromHandle(handle);
  await savePersistedFileHandle(handle, options?.kv);

  return {
    handle,
    ...readResult,
  };
}

export async function pickSaveFinerraFile(
  initialData: FinerraData,
  options?: {
    host?: FilePickerHost;
    kv?: KeyValueStore;
    suggestedName?: string;
  },
): Promise<{
  handle: FileHandleLike;
  data: FinerraData;
  lastModified: number;
  fileName: string;
} | null> {
  const host = resolvePickerHost(options?.host);
  if (!host || typeof host.showSaveFilePicker !== 'function') {
    throw new Error('File System Access API is not supported in this browser.');
  }

  let handle: FileHandleLike;
  try {
    handle = await host.showSaveFilePicker({
      suggestedName: options?.suggestedName ?? DEFAULT_FINERRA_FILENAME,
      types: JSON_PICKER_TYPES,
    });
  } catch (err) {
    if (isPickerAbortError(err)) {
      return null;
    }
    throw err;
  }

  const writeResult = await writeRawFinerraDataToHandle(handle, initialData);
  await savePersistedFileHandle(handle, options?.kv);

  return {
    handle,
    data: writeResult.data,
    lastModified: writeResult.lastModified,
    fileName: handle.name || options?.suggestedName || DEFAULT_FINERRA_FILENAME,
  };
}

export async function extractDroppedJsonInput(
  dataTransfer: {
    items?: ArrayLike<DroppedDataTransferItemLike> | null;
    files?: ArrayLike<File> | null;
  },
  allowFileSystemHandle: boolean,
): Promise<DroppedJsonInput | null> {
  let firstFileItem: DroppedDataTransferItemLike | null = null;
  if (dataTransfer.items) {
    for (let i = 0; i < dataTransfer.items.length; i += 1) {
      const candidate = dataTransfer.items[i];
      if (candidate && candidate.kind === 'file') {
        firstFileItem = candidate;
        break;
      }
    }
  }

  if (
    firstFileItem &&
    allowFileSystemHandle &&
    typeof firstFileItem.getAsFileSystemHandle === 'function'
  ) {
    try {
      const handle = await firstFileItem.getAsFileSystemHandle();
      if (handle) {
        if (handle.kind === 'file') {
          return { kind: 'handle', handle: handle as FileHandleLike };
        }
        throw new Error('Please drop a finance-data.json file, not a folder.');
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('not a folder')) {
        throw err;
      }
      // Fall back cleanly to reading as a plain File below
    }
  }

  const fallbackFromItem = firstFileItem?.getAsFile?.() ?? null;
  const fallbackFromFiles =
    dataTransfer.files && dataTransfer.files.length > 0 ? dataTransfer.files[0] ?? null : null;
  const file = fallbackFromItem ?? fallbackFromFiles;
  if (file) {
    return { kind: 'file', file };
  }

  return null;
}

export async function openDroppedFileHandle(
  handle: FileHandleLike,
  options?: {
    kv?: KeyValueStore;
    nowIso?: string;
  },
): Promise<
  | {
      mode: 'file_system';
      handle: FileHandleLike;
      data: FinerraData;
      lastModified: number;
      fileName: string;
    }
  | {
      mode: 'fallback';
      file: File;
      data: FinerraData;
      fileName: string;
    }
> {
  const readResult = await readFinerraDataFromHandle(handle);
  const permission = await requestFileHandlePermission(handle, 'readwrite');
  if (permission === 'granted') {
    const kv = options?.kv;
    const nowIso = options?.nowIso ?? new Date().toISOString();
    await savePersistedFileHandle(handle, kv);
    await savePersistedFileHandleMeta(
      { fileName: readResult.fileName, lastOpenedAt: nowIso },
      kv,
    );
    return {
      mode: 'file_system',
      handle,
      ...readResult,
    };
  }

  const file = await handle.getFile();
  return {
    mode: 'fallback',
    file,
    data: readResult.data,
    fileName: readResult.fileName,
  };
}

export function formatFinerraFileError(error: unknown, lang: Language = 'en'): string {
  const errT = getTranslations(lang).errors;

  if (error instanceof ZodError) {
    const hasUnsupportedVersion = error.issues.some(
      (issue) => issue.path[0] === 'schemaVersion',
    );
    if (hasUnsupportedVersion) {
      return errT.unsupportedVersion;
    }
    const firstIssue = error.issues[0];
    const message = firstIssue?.message ?? errT.schemaValidationFailed;
    return errT.invalidStructure(message);
  }

  if (
    error instanceof SyntaxError ||
    (error instanceof Error && /^(Invalid JSON|Could not parse JSON)/i.test(error.message))
  ) {
    return errT.malformedJson;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return errT.defaultOpenError;
}
