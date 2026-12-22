import { describe, expect, it, vi } from 'vitest';
import { createSampleFinansData } from '../engine/schema';
import {
  assertNoWriteConflict,
  compareFileMeta,
  DEFAULT_TIMESTAMP_JITTER_MS,
  inspectDiskForExternalUpdate,
  nextMeta,
  registerWindowFocusCheck,
  SyncConflictError,
} from './conflictGuard';

describe('conflictGuard', () => {
  it('treats identical revision and timestamp as no conflict', () => {
    const meta = { revision: 3, updatedAt: '2026-12-22T10:00:00.000Z' };
    const result = compareFileMeta(meta, { ...meta });
    expect(result).toEqual({
      hasConflict: false,
      isNewerOnDisk: false,
      reason: 'none',
      expected: meta,
      actual: meta,
      timeDeltaMs: 0,
    });
  });

  it('tolerates harmless ISO format and timestamp jitter within DEFAULT_TIMESTAMP_JITTER_MS', () => {
    const expected = { revision: 5, updatedAt: '2026-12-22T10:00:00.000Z' };
    const equivalentOffset = { revision: 5, updatedAt: '2026-12-22T17:00:00+07:00' };
    const plus2s = { revision: 5, updatedAt: '2026-12-22T10:00:02.000Z' };
    const minus2s = { revision: 5, updatedAt: '2026-12-22T09:59:58.000Z' };

    expect(DEFAULT_TIMESTAMP_JITTER_MS).toBe(2_000);
    expect(compareFileMeta(expected, equivalentOffset).hasConflict).toBe(false);
    expect(compareFileMeta(expected, plus2s).hasConflict).toBe(false);
    expect(compareFileMeta(expected, minus2s).hasConflict).toBe(false);
  });

  it('flags timestamp divergence beyond jitter tolerance when revisions match', () => {
    const expected = { revision: 5, updatedAt: '2026-12-22T10:00:00.000Z' };
    const newer = { revision: 5, updatedAt: '2026-12-22T10:00:02.001Z' };
    const older = { revision: 5, updatedAt: '2026-12-22T09:59:57.500Z' };

    const newerResult = compareFileMeta(expected, newer);
    expect(newerResult.hasConflict).toBe(true);
    expect(newerResult.isNewerOnDisk).toBe(true);
    expect(newerResult.reason).toBe('timestamp_diverged');
    expect(newerResult.timeDeltaMs).toBe(2_001);

    const olderResult = compareFileMeta(expected, older);
    expect(olderResult.hasConflict).toBe(true);
    expect(olderResult.isNewerOnDisk).toBe(false);
    expect(olderResult.reason).toBe('timestamp_diverged');
    expect(olderResult.timeDeltaMs).toBe(-2_500);
  });

  it('detects unparseable differing timestamp strings as timestamp_diverged', () => {
    const expected = { revision: 2, updatedAt: 'not-a-date-a' };
    const actual = { revision: 2, updatedAt: 'not-a-date-b' };

    const result = compareFileMeta(expected, actual);
    expect(result.hasConflict).toBe(true);
    expect(result.isNewerOnDisk).toBe(true);
    expect(result.reason).toBe('timestamp_diverged');
    expect(result.timeDeltaMs).toBeNull();
  });

  it('detects newer and older revision conflicts and throws typed SyncConflictError', () => {
    const diskData = createSampleFinansData('2026-12-22');
    diskData.meta.revision = 4;
    diskData.meta.updatedAt = '2026-12-22T10:00:00.000Z';

    expect(() =>
      assertNoWriteConflict(
        { revision: 3, updatedAt: '2026-12-22T09:59:00.000Z' },
        diskData,
      ),
    ).toThrow(SyncConflictError);

    try {
      assertNoWriteConflict(
        { revision: 3, updatedAt: '2026-12-22T09:59:00.000Z' },
        diskData,
      );
    } catch (err) {
      expect(err).toBeInstanceOf(SyncConflictError);
      const conflictErr = err as SyncConflictError;
      expect(conflictErr.code).toBe('SYNC_CONFLICT');
      expect(conflictErr.reason).toBe('newer_revision');
      expect(conflictErr.expectedMeta.revision).toBe(3);
      expect(conflictErr.diskMeta.revision).toBe(4);
      expect(conflictErr.diskData).toBe(diskData);
    }

    try {
      assertNoWriteConflict(
        { revision: 6, updatedAt: '2026-12-22T10:05:00.000Z' },
        diskData,
      );
    } catch (err) {
      const conflictErr = err as SyncConflictError;
      expect(conflictErr.reason).toBe('older_revision');
    }
  });

  it('advances meta revision while preserving unknown custom fields', () => {
    const updated = nextMeta(
      {
        revision: 7,
        updatedAt: '2026-12-22T09:00:00.000Z',
        currency: 'IDR',
        customFlag: 'keep-me',
      },
      '2026-12-22T10:30:00.000Z',
    );
    expect(updated).toEqual({
      revision: 8,
      updatedAt: '2026-12-22T10:30:00.000Z',
      currency: 'IDR',
      customFlag: 'keep-me',
    });
  });

  it('inspects disk metadata non-blockingly for focus refresh banner', async () => {
    const baseData = createSampleFinansData('2026-12-22');
    baseData.meta.revision = 2;
    baseData.meta.updatedAt = '2026-12-22T10:00:00.000Z';

    const unchanged = await inspectDiskForExternalUpdate({
      expectedMeta: { revision: 2, updatedAt: '2026-12-22T10:00:01.200Z' },
      readDiskData: async () => baseData,
    });
    expect(unchanged).toEqual({ status: 'unchanged' });

    const external = await inspectDiskForExternalUpdate({
      expectedMeta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z' },
      readDiskData: async () => baseData,
    });
    expect(external.status).toBe('external_change');
    if (external.status === 'external_change') {
      expect(external.isNewerOnDisk).toBe(true);
      expect(external.reason).toBe('newer_revision');
      expect(external.diskMeta.revision).toBe(2);
    }

    const unavailableNull = await inspectDiskForExternalUpdate({
      expectedMeta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z' },
      readDiskData: async () => null,
    });
    expect(unavailableNull).toEqual({ status: 'unavailable' });

    const unavailableThrow = await inspectDiskForExternalUpdate({
      expectedMeta: { revision: 1, updatedAt: '2026-12-22T09:00:00.000Z' },
      readDiskData: async () => {
        throw new Error('Permission revoked');
      },
    });
    expect(unavailableThrow).toEqual({ status: 'unavailable' });
  });

  it('guards window focus listener against overlapping in-flight checks and unsubscribes cleanly', async () => {
    const listeners = new Map<string, EventListener[]>();
    const fakeWindow = {
      addEventListener(type: string, listener: EventListener) {
        const list = listeners.get(type) ?? [];
        list.push(listener);
        listeners.set(type, list);
      },
      removeEventListener(type: string, listener: EventListener) {
        const list = listeners.get(type) ?? [];
        listeners.set(
          type,
          list.filter((l) => l !== listener),
        );
      },
    };

    let release!: () => void;
    const onFocus = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );

    const unsubscribe = registerWindowFocusCheck(onFocus, fakeWindow);
    const focusHandler = listeners.get('focus')?.[0];
    expect(focusHandler).toBeDefined();

    focusHandler!(new Event('focus'));
    focusHandler!(new Event('focus'));
    await Promise.resolve();
    expect(onFocus).toHaveBeenCalledTimes(1);

    release();
    await new Promise((r) => setTimeout(r, 0));

    focusHandler!(new Event('focus'));
    await Promise.resolve();
    expect(onFocus).toHaveBeenCalledTimes(2);

    unsubscribe();
    expect(listeners.get('focus')).toHaveLength(0);
  });
});
