import { describe, expect, it, vi } from 'vitest';
import { createSampleFinansData } from '../engine/schema';
import type { FinansData } from '../engine/types';
import { SyncConflictError } from './conflictGuard';
import {
  clearPersistedFileHandle,
  inspectPersistedHandleState,
  loadPersistedFileHandle,
  pickExistingFinansFile,
  pickSaveFinansFile,
  readFinansDataIfPermitted,
  savePersistedFileHandle,
  writeFinansDataWithConflictGuard,
  writeRawFinansDataToHandle,
  type FileHandleLike,
  type FilePermissionState,
  type FilePickerHost,
} from './fileSystem';
import { createMemoryKvStore } from './kv';

function createMockFileHandle(options: {
  name?: string;
  initialContent?: string;
  initialLastModified?: number;
  permission?: FilePermissionState;
  requestResult?: FilePermissionState;
  failWrite?: Error;
}) {
  let content = options.initialContent ?? '{}';
  let lastModified = options.initialLastModified ?? 1_700_000_000_000;
  let permission: FilePermissionState = options.permission ?? 'granted';

  const createWritable = vi.fn(async () => {
    let buffer = '';
    const abort = vi.fn(async () => {});
    const write = vi.fn(async (chunk: string | Blob | BufferSource) => {
      if (options.failWrite) {
        throw options.failWrite;
      }
      if (typeof chunk === 'string') {
        buffer = chunk;
      } else if (chunk instanceof Blob) {
        buffer = await chunk.text();
      }
    });
    const close = vi.fn(async () => {
      content = buffer;
      lastModified += 1_000;
    });
    return { write, close, abort };
  });

  const queryPermission = vi.fn(async () => permission);
  const requestPermission = vi.fn(async () => {
    permission = options.requestResult ?? 'granted';
    return permission;
  });

  const handle: FileHandleLike = {
    kind: 'file',
    name: options.name ?? 'finance-data.json',
    async getFile() {
      return new File([content], handle.name, {
        type: 'application/json',
        lastModified,
      });
    },
    createWritable,
    queryPermission,
    requestPermission,
  };

  return {
    handle,
    getContent: () => content,
    setContent: (next: string, nextLastModified?: number) => {
      content = next;
      if (nextLastModified !== undefined) {
        lastModified = nextLastModified;
      }
    },
    setPermission: (next: FilePermissionState) => {
      permission = next;
    },
    createWritable,
    queryPermission,
    requestPermission,
  };
}

describe('fileSystem adapter', () => {
  it('persists, inspects, and clears file handles for one-click permission re-grant', async () => {
    const kv = createMemoryKvStore();
    expect(await inspectPersistedHandleState(kv)).toEqual({ status: 'none' });

    const mock = createMockFileHandle({ permission: 'prompt' });
    await savePersistedFileHandle(mock.handle, kv);
    expect(await loadPersistedFileHandle(kv)).toBe(mock.handle);

    const needsPrompt = await inspectPersistedHandleState(kv);
    expect(needsPrompt).toEqual({
      status: 'needs_permission',
      handle: mock.handle,
      permission: 'prompt',
    });
    // Must not call requestPermission during passive inspection
    expect(mock.requestPermission).not.toHaveBeenCalled();

    mock.setPermission('granted');
    expect(await inspectPersistedHandleState(kv)).toEqual({
      status: 'ready',
      handle: mock.handle,
    });

    await clearPersistedFileHandle(kv);
    expect(await inspectPersistedHandleState(kv)).toEqual({ status: 'none' });
  });

  it('returns null cleanly when user cancels open/save file pickers', async () => {
    const kv = createMemoryKvStore();
    const abortError = new DOMException('User cancelled', 'AbortError');
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => {
        throw abortError;
      }),
      showSaveFilePicker: vi.fn(async () => {
        throw abortError;
      }),
    };

    const data = createSampleFinansData('2026-12-22');
    expect(await pickExistingFinansFile({ host, kv })).toBeNull();
    expect(await pickSaveFinansFile(data, { host, kv })).toBeNull();
    expect(await loadPersistedFileHandle(kv)).toBeNull();
  });

  it('picks, reads, and writes finance-data.json while preserving unknown fields', async () => {
    const kv = createMemoryKvStore();
    const sample = createSampleFinansData('2026-12-22') as FinansData & {
      futureExt: string;
    };
    sample.futureExt = 'preserve-me';
    sample.meta.deviceTag = 'macbook-pro';

    const mock = createMockFileHandle({
      initialContent: JSON.stringify(sample),
      permission: 'granted',
    });
    const host: FilePickerHost = {
      showOpenFilePicker: vi.fn(async () => [mock.handle]),
      showSaveFilePicker: vi.fn(async () => mock.handle),
    };

    const opened = await pickExistingFinansFile({ host, kv });
    expect(opened).not.toBeNull();
    expect(opened!.data.futureExt).toBe('preserve-me');
    expect(opened!.data.meta.deviceTag).toBe('macbook-pro');
    expect(await loadPersistedFileHandle(kv)).toBe(mock.handle);

    const updated = {
      ...opened!.data,
      meta: {
        ...opened!.data.meta,
        revision: 2,
        updatedAt: '2026-12-22T11:00:00.000Z',
      },
    };
    const saved = await pickSaveFinansFile(updated, { host, kv });
    expect(saved).not.toBeNull();

    const diskParsed = JSON.parse(mock.getContent()) as Record<string, unknown>;
    expect(diskParsed.futureExt).toBe('preserve-me');
    expect((diskParsed.meta as Record<string, unknown>).deviceTag).toBe('macbook-pro');
    expect((diskParsed.meta as Record<string, unknown>).revision).toBe(2);
  });

  it('ignores OS File.lastModified changes when meta matches within jitter tolerance', async () => {
    const sample = createSampleFinansData('2026-12-22');
    sample.meta.revision = 3;
    sample.meta.updatedAt = '2026-12-22T10:00:00.000Z';

    const mock = createMockFileHandle({
      initialContent: JSON.stringify({
        ...sample,
        meta: { ...sample.meta, updatedAt: '2026-12-22T10:00:01.500Z' },
      }),
      // OS / cloud sync touched file mtime hours later
      initialLastModified: 1_900_000_000_000,
    });

    const nextData: FinansData = {
      ...sample,
      meta: {
        ...sample.meta,
        revision: 4,
        updatedAt: '2026-12-22T10:05:00.000Z',
      },
    };

    const result = await writeFinansDataWithConflictGuard({
      handle: mock.handle,
      data: nextData,
      expectedMeta: { revision: 3, updatedAt: '2026-12-22T10:00:00.000Z' },
    });

    expect(result.data.meta.revision).toBe(4);
    expect(mock.createWritable).toHaveBeenCalledTimes(1);
    expect(JSON.parse(mock.getContent()).meta.revision).toBe(4);
  });

  it('throws SyncConflictError and never opens createWritable() on external modification', async () => {
    const sample = createSampleFinansData('2026-12-22');
    sample.meta.revision = 10;
    sample.meta.updatedAt = '2026-12-22T10:15:00.000Z';

    const mock = createMockFileHandle({
      initialContent: JSON.stringify(sample),
    });

    const localEdit: FinansData = {
      ...sample,
      meta: {
        ...sample.meta,
        revision: 9,
        updatedAt: '2026-12-22T10:12:00.000Z',
      },
    };

    await expect(
      writeFinansDataWithConflictGuard({
        handle: mock.handle,
        data: localEdit,
        expectedMeta: { revision: 8, updatedAt: '2026-12-22T10:00:00.000Z' },
      }),
    ).rejects.toThrow(SyncConflictError);

    expect(mock.createWritable).not.toHaveBeenCalled();
    expect(JSON.parse(mock.getContent()).meta.revision).toBe(10);
  });

  it('returns null on readFinansDataIfPermitted when read permission is not granted', async () => {
    const sample = createSampleFinansData('2026-12-22');
    const mock = createMockFileHandle({
      initialContent: JSON.stringify(sample),
      permission: 'prompt',
    });

    expect(await readFinansDataIfPermitted(mock.handle)).toBeNull();
    expect(mock.requestPermission).not.toHaveBeenCalled();
  });

  it('aborts the writable stream if write throws', async () => {
    const sample = createSampleFinansData('2026-12-22');
    const mock = createMockFileHandle({
      initialContent: JSON.stringify(sample),
      failWrite: new Error('Disk full'),
    });

    await expect(writeRawFinansDataToHandle(mock.handle, sample)).rejects.toThrow(
      'Disk full',
    );
    const stream = await mock.createWritable.mock.results[0]?.value;
    expect(stream.abort).toHaveBeenCalledTimes(1);
  });
});
