import { parseFinansData } from '../engine/schema';
import type { FinansData } from '../engine/types';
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

export const FILE_HANDLE_STORAGE_KEY = 'finans:file-handle:v1';
export const DEFAULT_FINANS_FILENAME = 'finance-data.json';

const JSON_PICKER_TYPES: FilePickerTypeOption[] = [
  {
    description: 'FINANS JSON Data',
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

export function isPickerAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function serializeFinansData(data: FinansData): string {
  const validated = parseFinansData(data);
  return `${JSON.stringify(validated, null, 2)}\n`;
}

export async function savePersistedFileHandle(
  handle: FileHandleLike,
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<void> {
  await kv.set(FILE_HANDLE_STORAGE_KEY, handle);
}

export async function loadPersistedFileHandle(
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<FileHandleLike | null> {
  const stored = await kv.get<FileHandleLike>(FILE_HANDLE_STORAGE_KEY);
  return stored ?? null;
}

export async function clearPersistedFileHandle(
  kv: KeyValueStore = getDefaultKvStore(),
): Promise<void> {
  await kv.del(FILE_HANDLE_STORAGE_KEY);
}

export async function queryFileHandlePermission(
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
): Promise<PersistedHandleInspection> {
  const handle = await loadPersistedFileHandle(kv);
  if (!handle) {
    return { status: 'none' };
  }

  const permission = await queryFileHandlePermission(handle, 'readwrite');
  if (permission === 'granted') {
    return { status: 'ready', handle };
  }

  return {
    status: 'needs_permission',
    handle,
    permission,
  };
}

export async function readFinansDataFromHandle(handle: FileHandleLike): Promise<{
  data: FinansData;
  lastModified: number;
  fileName: string;
}> {
  const file = await handle.getFile();
  const rawText = await file.text();
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown JSON parse error';
    throw new Error(`Invalid JSON in "${file.name}": ${detail}`);
  }
  const data = parseFinansData(parsedJson);
  return {
    data,
    lastModified: file.lastModified,
    fileName: file.name || handle.name,
  };
}

/**
 * Safe read helper for window-focus checks: returns `null` if read permission
 * is not already granted, avoiding unexpected permission prompts.
 */
export async function readFinansDataIfPermitted(handle: FileHandleLike): Promise<{
  data: FinansData;
  lastModified: number;
  fileName: string;
} | null> {
  const permission = await queryFileHandlePermission(handle, 'read');
  if (permission !== 'granted') {
    return null;
  }
  return readFinansDataFromHandle(handle);
}

/**
 * Validates and writes `data` cleanly using `createWritable()`.
 * Aborts the writable stream if writing or closing fails.
 */
export async function writeRawFinansDataToHandle(
  handle: FileHandleLike,
  data: FinansData,
): Promise<{ data: FinansData; lastModified: number }> {
  const permission = await requestFileHandlePermission(handle, 'readwrite');
  if (permission !== 'granted') {
    throw new Error(`Read/write permission is required to save "${handle.name}".`);
  }

  const validated = parseFinansData(data);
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
export async function writeFinansDataWithConflictGuard(params: {
  handle: FileHandleLike;
  data: FinansData;
  expectedMeta: MetaSnapshot | null;
  forceOverwrite?: boolean;
  jitterToleranceMs?: number;
}): Promise<{ data: FinansData; lastModified: number }> {
  const permission = await requestFileHandlePermission(params.handle, 'readwrite');
  if (permission !== 'granted') {
    throw new Error(`Read/write permission is required to save "${params.handle.name}".`);
  }

  if (!params.forceOverwrite && params.expectedMeta !== null) {
    const disk = await readFinansDataFromHandle(params.handle);
    assertNoWriteConflict(params.expectedMeta, disk.data, params.jitterToleranceMs);
  }

  return writeRawFinansDataToHandle(params.handle, params.data);
}

export async function pickExistingFinansFile(options?: {
  host?: FilePickerHost;
  kv?: KeyValueStore;
}): Promise<{
  handle: FileHandleLike;
  data: FinansData;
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

  const readResult = await readFinansDataFromHandle(handle);
  await savePersistedFileHandle(handle, options?.kv);

  return {
    handle,
    ...readResult,
  };
}

export async function pickSaveFinansFile(
  initialData: FinansData,
  options?: {
    host?: FilePickerHost;
    kv?: KeyValueStore;
    suggestedName?: string;
  },
): Promise<{
  handle: FileHandleLike;
  data: FinansData;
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
      suggestedName: options?.suggestedName ?? DEFAULT_FINANS_FILENAME,
      types: JSON_PICKER_TYPES,
    });
  } catch (err) {
    if (isPickerAbortError(err)) {
      return null;
    }
    throw err;
  }

  const writeResult = await writeRawFinansDataToHandle(handle, initialData);
  await savePersistedFileHandle(handle, options?.kv);

  return {
    handle,
    data: writeResult.data,
    lastModified: writeResult.lastModified,
    fileName: handle.name || options?.suggestedName || DEFAULT_FINANS_FILENAME,
  };
}
