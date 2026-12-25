import { DEFAULT_CURRENCY } from '../engine/currency';
import type { FinerraData, FinerraMeta } from '../engine/types';

export const DEFAULT_TIMESTAMP_JITTER_MS = 2_000;

export type MetaSnapshot = Pick<FinerraMeta, 'revision' | 'updatedAt'>;

export type ConflictReason =
  | 'none'
  | 'newer_revision'
  | 'older_revision'
  | 'timestamp_diverged';

export interface ConflictCheckResult {
  hasConflict: boolean;
  isNewerOnDisk: boolean;
  reason: ConflictReason;
  expected: MetaSnapshot;
  actual: MetaSnapshot;
  timeDeltaMs: number | null;
}

export class SyncConflictError extends Error {
  readonly code = 'SYNC_CONFLICT' as const;
  readonly expectedMeta: MetaSnapshot;
  readonly diskMeta: MetaSnapshot;
  readonly reason: Exclude<ConflictReason, 'none'>;
  readonly diskData?: FinerraData;

  constructor(params: {
    message?: string;
    expectedMeta: MetaSnapshot;
    diskMeta: MetaSnapshot;
    reason: Exclude<ConflictReason, 'none'>;
    diskData?: FinerraData;
  }) {
    super(
      params.message ??
        `External modification detected (${params.reason}): expected revision ${params.expectedMeta.revision}, found ${params.diskMeta.revision}.`,
    );
    this.name = 'SyncConflictError';
    this.expectedMeta = params.expectedMeta;
    this.diskMeta = params.diskMeta;
    this.reason = params.reason;
    if (params.diskData !== undefined) {
      this.diskData = params.diskData;
    }
    Object.setPrototypeOf(this, SyncConflictError.prototype);
  }
}

/**
 * Compares expected in-memory file metadata against on-disk `meta.revision`
 * and `meta.updatedAt`. Ignores OS/sync timestamp jitter within
 * `jitterToleranceMs` (default 2,000 ms) when revisions match.
 */
export function compareFileMeta(
  expected: MetaSnapshot,
  actual: MetaSnapshot,
  jitterToleranceMs: number = DEFAULT_TIMESTAMP_JITTER_MS,
): ConflictCheckResult {
  const expectedMs = Date.parse(expected.updatedAt);
  const actualMs = Date.parse(actual.updatedAt);
  const timeDeltaMs =
    Number.isFinite(expectedMs) && Number.isFinite(actualMs)
      ? actualMs - expectedMs
      : null;

  if (actual.revision > expected.revision) {
    return {
      hasConflict: true,
      isNewerOnDisk: true,
      reason: 'newer_revision',
      expected,
      actual,
      timeDeltaMs,
    };
  }

  if (actual.revision < expected.revision) {
    return {
      hasConflict: true,
      isNewerOnDisk: false,
      reason: 'older_revision',
      expected,
      actual,
      timeDeltaMs,
    };
  }

  if (actual.updatedAt === expected.updatedAt) {
    return {
      hasConflict: false,
      isNewerOnDisk: false,
      reason: 'none',
      expected,
      actual,
      timeDeltaMs: 0,
    };
  }

  if (timeDeltaMs !== null && Math.abs(timeDeltaMs) <= jitterToleranceMs) {
    return {
      hasConflict: false,
      isNewerOnDisk: false,
      reason: 'none',
      expected,
      actual,
      timeDeltaMs,
    };
  }

  if (timeDeltaMs !== null) {
    return {
      hasConflict: true,
      isNewerOnDisk: timeDeltaMs > 0,
      reason: 'timestamp_diverged',
      expected,
      actual,
      timeDeltaMs,
    };
  }

  return {
    hasConflict: true,
    isNewerOnDisk: true,
    reason: 'timestamp_diverged',
    expected,
    actual,
    timeDeltaMs: null,
  };
}

/**
 * Throws a typed `SyncConflictError` if on-disk metadata diverges beyond
 * acceptable timestamp jitter from the expected metadata.
 */
export function assertNoWriteConflict(
  expectedMeta: MetaSnapshot,
  diskData: FinerraData,
  jitterToleranceMs: number = DEFAULT_TIMESTAMP_JITTER_MS,
): void {
  const result = compareFileMeta(expectedMeta, diskData.meta, jitterToleranceMs);
  if (result.hasConflict && result.reason !== 'none') {
    throw new SyncConflictError({
      expectedMeta,
      diskMeta: {
        revision: diskData.meta.revision,
        updatedAt: diskData.meta.updatedAt,
      },
      reason: result.reason,
      diskData,
    });
  }
}

/**
 * Advances `meta.revision` by 1 and updates `meta.updatedAt` while preserving
 * any unknown custom fields stored on `meta`.
 */
export function nextMeta(
  currentMeta: FinerraMeta,
  nowIso: string = new Date().toISOString(),
): FinerraMeta {
  return {
    ...currentMeta,
    revision: currentMeta.revision + 1,
    updatedAt: nowIso,
    currency: currentMeta.currency ?? DEFAULT_CURRENCY,
  };
}

export type FocusRefreshCheckResult =
  | { status: 'unchanged' }
  | {
      status: 'external_change';
      isNewerOnDisk: boolean;
      reason: Exclude<ConflictReason, 'none'>;
      diskMeta: MetaSnapshot;
      diskData: FinerraData;
    }
  | { status: 'unavailable' };

/**
 * Non-blocking metadata inspection for window-focus refresh checks.
 * Returns `{ status: 'unavailable' }` if the file cannot be read without a prompt.
 */
export async function inspectDiskForExternalUpdate(params: {
  readDiskData: () => Promise<FinerraData | null>;
  expectedMeta: MetaSnapshot;
  jitterToleranceMs?: number;
}): Promise<FocusRefreshCheckResult> {
  let diskData: FinerraData | null;
  try {
    diskData = await params.readDiskData();
  } catch {
    return { status: 'unavailable' };
  }

  if (diskData === null) {
    return { status: 'unavailable' };
  }

  const result = compareFileMeta(
    params.expectedMeta,
    diskData.meta,
    params.jitterToleranceMs,
  );

  if (!result.hasConflict || result.reason === 'none') {
    return { status: 'unchanged' };
  }

  return {
    status: 'external_change',
    isNewerOnDisk: result.isNewerOnDisk,
    reason: result.reason,
    diskMeta: {
      revision: diskData.meta.revision,
      updatedAt: diskData.meta.updatedAt,
    },
    diskData,
  };
}

/**
 * Registers a window `focus` listener with an in-flight guard so rapid
 * tab/window switching never triggers overlapping disk reads.
 */
export function registerWindowFocusCheck(
  onFocusCheck: () => void | Promise<void>,
  target?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> | null,
): () => void {
  const eventTarget =
    target !== undefined ? target : typeof window !== 'undefined' ? window : null;

  if (!eventTarget) {
    return () => {};
  }

  let inFlight = false;

  const listener = () => {
    if (inFlight) return;
    inFlight = true;
    Promise.resolve()
      .then(() => onFocusCheck())
      .catch(() => {
        // Non-blocking background check; errors are handled inside the callback.
      })
      .finally(() => {
        inFlight = false;
      });
  };

  eventTarget.addEventListener('focus', listener);
  return () => {
    eventTarget.removeEventListener('focus', listener);
  };
}
