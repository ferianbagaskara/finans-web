import { z } from 'zod';
import { addDays, addMonths, addMonthsToYearMonth, endOfMonth, todayISODate, toYearMonth } from './dates';
import { isValidISODate } from './dates';
import type { FinansData, ISODate } from './types';

export const ISODateSchema = z
  .string()
  .refine(isValidISODate, { message: 'Expected valid YYYY-MM-DD calendar date' });

export const LiquidityTierSchema = z.enum(['full_liquid', 'semi_liquid', 'non_liquid']);

export const FinansMetaSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    updatedAt: z.string().min(1),
    currency: z.literal('IDR').default('IDR'),
  })
  .passthrough();

export const AccountSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    tier: LiquidityTierSchema,
    category: z.string().optional(),
    maturityDate: ISODateSchema.optional(),
    createdAt: ISODateSchema.optional(),
  })
  .passthrough();

export const SnapshotSchema = z
  .object({
    id: z.string().min(1),
    accountId: z.string().min(1),
    date: ISODateSchema,
    balance: z.number().finite().nonnegative(),
    note: z.string().optional(),
  })
  .passthrough();

export const SelfDebtItemSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    category: z.string().optional(),
    purchasePrice: z.number().finite().positive(),
    boughtDate: ISODateSchema,
    refreshDate: ISODateSchema,
    closedEarlyDate: ISODateSchema.optional(),
    resalePrice: z.number().finite().nonnegative().optional(),
    note: z.string().optional(),
  })
  .passthrough()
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

export const FinansDataSchema = z
  .object({
    schemaVersion: z.literal(1),
    meta: FinansMetaSchema,
    accounts: z.array(AccountSchema),
    snapshots: z.array(SnapshotSchema),
    selfDebtItems: z.array(SelfDebtItemSchema),
  })
  .passthrough();

export function parseFinansData(input: unknown): FinansData {
  return FinansDataSchema.parse(input) as FinansData;
}

export function safeParseFinansData(input: unknown) {
  return FinansDataSchema.safeParse(input);
}

/**
 * Generates realistic IDR first-run preview data anchored to `today`
 * (defaults to local calendar today). Includes >3 Full Liquid accounts,
 * a Non-Liquid deposit maturing within 30 days, 7 months of snapshot history,
 * and active + paid-off self-debt items.
 */
export function createSampleFinansData(today: ISODate = todayISODate()): FinansData {
  const currentYm = toYearMonth(today);
  const mMinus6 = endOfMonth(addMonthsToYearMonth(currentYm, -6));
  const mMinus5 = endOfMonth(addMonthsToYearMonth(currentYm, -5));
  const mMinus4 = endOfMonth(addMonthsToYearMonth(currentYm, -4));
  const mMinus3 = endOfMonth(addMonthsToYearMonth(currentYm, -3));
  const mMinus2 = endOfMonth(addMonthsToYearMonth(currentYm, -2));
  const mMinus1 = endOfMonth(addMonthsToYearMonth(currentYm, -1));

  const accounts: FinansData['accounts'] = [
    {
      id: 'acc-bca',
      name: 'BCA Tahapan',
      tier: 'full_liquid',
      category: 'Bank',
      createdAt: mMinus6,
    },
    {
      id: 'acc-jago',
      name: 'Bank Jago Pockets',
      tier: 'full_liquid',
      category: 'Digital Bank',
      createdAt: mMinus6,
    },
    {
      id: 'acc-mandiri',
      name: 'Mandiri Payroll',
      tier: 'full_liquid',
      category: 'Bank',
      createdAt: mMinus6,
    },
    {
      id: 'acc-gopay',
      name: 'GoPay & Cash',
      tier: 'full_liquid',
      category: 'E-Wallet',
      createdAt: mMinus6,
    },
    {
      id: 'acc-bibit-rdpu',
      name: 'Bibit Money Market',
      tier: 'semi_liquid',
      category: 'Mutual Fund',
      createdAt: mMinus6,
    },
    {
      id: 'acc-sbn-sbr',
      name: 'Obligasi FR / SBN',
      tier: 'semi_liquid',
      category: 'Government Bond',
      createdAt: mMinus6,
    },
    {
      id: 'acc-idx-stock',
      name: 'Stockbit IDX',
      tier: 'semi_liquid',
      category: 'Equities',
      createdAt: mMinus6,
    },
    {
      id: 'acc-deposito-bca',
      name: 'Deposito BCA 6M',
      tier: 'non_liquid',
      category: 'Time Deposit',
      maturityDate: addDays(today, 18),
      createdAt: mMinus6,
    },
    {
      id: 'acc-emas',
      name: 'Antam Gold Vault',
      tier: 'non_liquid',
      category: 'Gold',
      createdAt: mMinus6,
    },
    {
      id: 'acc-sbn-locked',
      name: 'ST012 Sukuk Tabungan',
      tier: 'non_liquid',
      category: 'Sukuk',
      maturityDate: addMonths(today, 11),
      createdAt: mMinus6,
    },
  ];

  const series: Array<{ date: ISODate; balances: Record<string, number> }> = [
    {
      date: mMinus6,
      balances: {
        'acc-bca': 26_500_000,
        'acc-jago': 14_000_000,
        'acc-mandiri': 8_200_000,
        'acc-gopay': 2_100_000,
        'acc-bibit-rdpu': 42_000_000,
        'acc-sbn-sbr': 35_000_000,
        'acc-idx-stock': 18_500_000,
        'acc-deposito-bca': 50_000_000,
        'acc-emas': 22_000_000,
        'acc-sbn-locked': 25_000_000,
      },
    },
    {
      date: mMinus5,
      balances: {
        'acc-bca': 28_000_000,
        'acc-jago': 15_500_000,
        'acc-mandiri': 9_000_000,
        'acc-gopay': 1_900_000,
        'acc-bibit-rdpu': 44_200_000,
        'acc-sbn-sbr': 35_000_000,
        'acc-idx-stock': 19_100_000,
        'acc-deposito-bca': 50_000_000,
        'acc-emas': 22_800_000,
      },
    },
    {
      date: mMinus4,
      balances: {
        'acc-bca': 29_400_000,
        'acc-jago': 16_800_000,
        'acc-mandiri': 8_600_000,
        'acc-gopay': 2_400_000,
        'acc-bibit-rdpu': 46_500_000,
        'acc-sbn-sbr': 35_000_000,
        'acc-idx-stock': 20_400_000,
        'acc-emas': 23_400_000,
      },
    },
    {
      date: mMinus3,
      balances: {
        'acc-bca': 31_000_000,
        'acc-jago': 18_200_000,
        'acc-mandiri': 9_500_000,
        'acc-gopay': 2_200_000,
        'acc-bibit-rdpu': 49_000_000,
        'acc-idx-stock': 21_200_000,
        'acc-emas': 24_100_000,
      },
    },
    {
      date: mMinus2,
      balances: {
        'acc-bca': 32_500_000,
        'acc-jago': 19_400_000,
        'acc-mandiri': 10_100_000,
        'acc-gopay': 2_600_000,
        'acc-bibit-rdpu': 52_000_000,
        'acc-sbn-sbr': 40_000_000,
        'acc-idx-stock': 22_800_000,
        'acc-emas': 24_900_000,
      },
    },
    {
      date: mMinus1,
      balances: {
        'acc-bca': 34_200_000,
        'acc-jago': 21_000_000,
        'acc-mandiri': 11_200_000,
        'acc-gopay': 2_300_000,
        'acc-bibit-rdpu': 54_800_000,
        'acc-idx-stock': 23_500_000,
        'acc-emas': 25_600_000,
      },
    },
    {
      date: today,
      balances: {
        'acc-bca': 36_800_000,
        'acc-jago': 22_500_000,
        'acc-mandiri': 12_000_000,
        'acc-gopay': 2_750_000,
        'acc-bibit-rdpu': 58_000_000,
        'acc-sbn-sbr': 40_000_000,
        'acc-idx-stock': 24_900_000,
        'acc-deposito-bca': 50_000_000,
        'acc-emas': 26_500_000,
        'acc-sbn-locked': 25_000_000,
      },
    },
  ];

  const snapshots: FinansData['snapshots'] = [];
  let snapIdx = 1;
  for (const point of series) {
    for (const [accountId, balance] of Object.entries(point.balances)) {
      snapshots.push({
        id: `snap-${snapIdx++}`,
        accountId,
        date: point.date,
        balance,
      });
    }
  }

  const selfDebtItems: FinansData['selfDebtItems'] = [
    {
      id: 'sd-macbook',
      name: 'MacBook Pro 14"',
      category: 'Work',
      purchasePrice: 28_500_000,
      boughtDate: addMonths(today, -8),
      refreshDate: addMonths(today, 28),
    },
    {
      id: 'sd-iphone',
      name: 'iPhone 16 Pro',
      category: 'Tech',
      purchasePrice: 18_900_000,
      boughtDate: addMonths(today, -5),
      refreshDate: addMonths(today, 19),
    },
    {
      id: 'sd-chair',
      name: 'Herman Miller Sayl',
      category: 'Workspace',
      purchasePrice: 11_400_000,
      boughtDate: addMonths(today, -10),
      refreshDate: addMonths(today, 14),
    },
    {
      id: 'sd-camera',
      name: 'Fujifilm X100VI',
      category: 'Hobby',
      purchasePrice: 24_000_000,
      boughtDate: addMonths(today, -3),
      refreshDate: addMonths(today, 33),
    },
    {
      id: 'sd-airpods',
      name: 'AirPods Pro 2',
      category: 'Tech',
      purchasePrice: 3_600_000,
      boughtDate: addMonths(today, -15),
      refreshDate: addDays(today, -24),
    },
  ];

  return parseFinansData({
    schemaVersion: 1,
    meta: {
      revision: 1,
      updatedAt: `${today}T09:00:00.000Z`,
      currency: 'IDR',
    },
    accounts,
    snapshots,
    selfDebtItems,
  });
}
