import { z } from 'zod';
import {
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from './currency';
import { isValidISODate } from './dates';
import type { FinerraData } from './types';

export const MAX_FINERRA_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_FINERRA_AMOUNT = 1e15;
export const MAX_SNAPSHOT_NOTE_LENGTH = 200;

/**
 * Normalizes a snapshot note: trims whitespace, omits empty values,
 * and caps length at MAX_SNAPSHOT_NOTE_LENGTH (200 chars).
 */
export function normalizeSnapshotNote(
  raw: string | null | undefined,
): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, MAX_SNAPSHOT_NOTE_LENGTH);
  return trimmed.length > 0 ? trimmed : undefined;
}

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripDangerousKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      clean[key] = stripDangerousKeys(entry);
    }
    return clean;
  }
  return value;
}

const ISODateSchema = z
  .string()
  .refine(isValidISODate, { message: 'Expected valid YYYY-MM-DD calendar date' });

const LiquidityTierSchema = z.enum(['full_liquid', 'semi_liquid', 'non_liquid']);

const CurrencyCodeSchema = z.enum(SUPPORTED_CURRENCIES);

const FinerraMetaSchema = z.looseObject({
  revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  updatedAt: z.string().min(1),
  currency: CurrencyCodeSchema.optional().default(DEFAULT_CURRENCY),
});

const AccountSchema = z.looseObject({
  id: z.string().min(1),
  name: z.string().min(1),
  tier: LiquidityTierSchema,
  category: z.string().optional(),
  maturityDate: ISODateSchema.optional(),
  createdAt: ISODateSchema.optional(),
});

const SnapshotNoteSchema = z.string().trim().max(MAX_SNAPSHOT_NOTE_LENGTH);

const SnapshotSchema = z.looseObject({
  id: z.string().min(1),
  accountId: z.string().min(1),
  date: ISODateSchema,
  balance: z.number().finite().min(0).max(MAX_FINERRA_AMOUNT),
  note: SnapshotNoteSchema.optional(),
  notes: z.record(z.string().min(1), SnapshotNoteSchema).optional(),
});

const SelfDebtItemSchema = z
  .looseObject({
    id: z.string().min(1),
    name: z.string().min(1),
    category: z.string().optional(),
    purchasePrice: z.number().finite().positive().max(MAX_FINERRA_AMOUNT),
    boughtDate: ISODateSchema,
    refreshDate: ISODateSchema,
    closedEarlyDate: ISODateSchema.optional(),
    resalePrice: z.number().finite().min(0).max(MAX_FINERRA_AMOUNT).optional(),
    note: z.string().optional(),
  })
  .refine((item) => item.refreshDate > item.boughtDate, {
    message: 'refreshDate must be strictly after boughtDate',
    path: ['refreshDate'],
  })
  .refine(
    (item) => !item.closedEarlyDate || item.closedEarlyDate >= item.boughtDate,
    {
      message: 'closedEarlyDate cannot be before boughtDate',
      path: ['closedEarlyDate'],
    },
  );

export const FinerraDataSchema = z.looseObject({
  schemaVersion: z.literal(1),
  meta: FinerraMetaSchema,
  accounts: z.array(AccountSchema),
  snapshots: z.array(SnapshotSchema),
  selfDebtItems: z.array(SelfDebtItemSchema),
});

export function parseFinerraData(input: unknown): FinerraData {
  return FinerraDataSchema.parse(stripDangerousKeys(input)) as FinerraData;
}

export function safeParseFinerraData(input: unknown) {
  return FinerraDataSchema.safeParse(stripDangerousKeys(input));
}

/**
 * Safely parses and validates untrusted JSON text from disk/drop/import:
 * enforces the 10 MB byte cap, strips prototype-pollution keys during parse,
 * and validates strictly against the schemaVersion 1 Zod schema.
 */
export function parseUntrustedFinerraJson(
  rawText: string,
  sourceLabel?: string,
): FinerraData {
  if (rawText.length > MAX_FINERRA_FILE_BYTES) {
    throw new Error('File is too large (maximum size is 10 MB).');
  }
  const byteLength = new TextEncoder().encode(rawText).byteLength;
  if (byteLength > MAX_FINERRA_FILE_BYTES) {
    throw new Error('File is too large (maximum size is 10 MB).');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) =>
      DANGEROUS_KEYS.has(key) ? undefined : value,
    );
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown JSON parse error';
    const label = sourceLabel ? ` in "${sourceLabel}"` : '';
    throw new Error(`Invalid JSON${label}: ${detail}`);
  }

  return parseFinerraData(parsed);
}

/**
 * Creates a clean, empty schemaVersion 1 payload for a new finance-data.json file.
 */
export function createEmptyFinanceData(
  nowIso: string = new Date().toISOString(),
  currency: CurrencyCode = DEFAULT_CURRENCY,
): FinerraData {
  return parseFinerraData({
    schemaVersion: 1,
    meta: {
      revision: 1,
      updatedAt: nowIso,
      currency,
    },
    accounts: [],
    snapshots: [],
    selfDebtItems: [],
  });
}
