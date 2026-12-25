import { DEFAULT_CURRENCY, type CurrencyCode } from './currency';
import {
  addDays,
  addMonths,
  addMonthsToYearMonth,
  endOfMonth,
  parseISODate,
  startOfMonth,
  todayISODate,
  toYearMonth,
} from './dates';
import { parseFinerraData } from './schema';
import type { Account, FinerraData, ISODate, SelfDebtItem, Snapshot } from './types';

interface AccountBalanceSeriesSpec {
  accountId: string;
  balances: readonly number[]; // 14 monthly points (offset -13..0)
}

/**
 * Creates a realistic, dynamically anchored schemaVersion 1 example payload
 * for client-side test-drive downloads. All dates are derived from `today`
 * using local calendar arithmetic so charts and countdowns never go stale.
 */
export function createExampleFinanceData(
  today: ISODate = todayISODate(),
  currency: CurrencyCode = DEFAULT_CURRENCY,
): FinerraData {
  // Validate anchor date strictly as a YYYY-MM-DD calendar string.
  parseISODate(today);

  const todayYm = toYearMonth(today);
  const createdAt = startOfMonth(addMonthsToYearMonth(todayYm, -13));

  const accounts: Account[] = [
    // Full Liquid (4 accounts -> demonstrates Overview top 3 + "+1 more account")
    {
      id: 'acc-bca-tahapan',
      name: 'BCA Tahapan',
      tier: 'full_liquid',
      category: 'Bank',
      createdAt,
    },
    {
      id: 'acc-jago-pocket',
      name: 'Bank Jago Pockets',
      tier: 'full_liquid',
      category: 'Digital Bank',
      createdAt,
    },
    {
      id: 'acc-seabank',
      name: 'SeaBank Savings',
      tier: 'full_liquid',
      category: 'Digital Bank',
      createdAt,
    },
    {
      id: 'acc-gopay-cash',
      name: 'GoPay & Cash',
      tier: 'full_liquid',
      category: 'E-Wallet',
      createdAt,
    },

    // Semi-Liquid (3 accounts)
    {
      id: 'acc-bibit-rdpu',
      name: 'Bibit Money Market',
      tier: 'semi_liquid',
      category: 'Mutual Fund',
      createdAt,
    },
    {
      id: 'acc-stockbit-idx',
      name: 'Stockbit IDX Equity',
      tier: 'semi_liquid',
      category: 'Stocks',
      createdAt,
    },
    {
      id: 'acc-jenius-usd',
      name: 'Jenius USD Savings',
      tier: 'semi_liquid',
      category: 'FX Savings',
      createdAt,
    },

    // Non-Liquid (3 accounts, including one maturing within 20 days)
    {
      id: 'acc-sbr-bond',
      name: 'SBR Retail Bond',
      tier: 'non_liquid',
      category: 'Gov Bond',
      maturityDate: addDays(today, 14),
      createdAt,
    },
    {
      id: 'acc-mandiri-dep',
      name: 'Mandiri Time Deposit',
      tier: 'non_liquid',
      category: 'Time Deposit',
      maturityDate: addMonths(today, 5),
      createdAt,
    },
    {
      id: 'acc-antam-gold',
      name: 'Antam Gold Bar',
      tier: 'non_liquid',
      category: 'Gold',
      createdAt,
    },
  ];

  // 14 months of balances (offsets -13..0) with steady growth and one modest
  // pullback at offset -4 (index 9) so monthly growth shows positive & negative bars.
  const balanceSpecs: readonly AccountBalanceSeriesSpec[] = [
    {
      accountId: 'acc-bca-tahapan',
      balances: [
        14_200_000, 15_100_000, 14_800_000, 16_400_000, 17_200_000,
        16_900_000, 18_500_000, 19_800_000, 21_000_000, 17_600_000,
        19_400_000, 21_200_000, 22_800_000, 24_500_000,
      ],
    },
    {
      accountId: 'acc-jago-pocket',
      balances: [
        9_500_000, 10_200_000, 10_900_000, 11_400_000, 12_100_000,
        12_600_000, 13_200_000, 13_800_000, 14_400_000, 13_500_000,
        14_800_000, 15_600_000, 16_300_000, 17_200_000,
      ],
    },
    {
      accountId: 'acc-seabank',
      balances: [
        6_800_000, 7_100_000, 7_450_000, 7_900_000, 8_200_000,
        8_650_000, 9_100_000, 9_450_000, 9_900_000, 9_600_000,
        10_200_000, 10_750_000, 11_300_000, 11_800_000,
      ],
    },
    {
      accountId: 'acc-gopay-cash',
      balances: [
        1_850_000, 2_100_000, 1_750_000, 2_250_000, 2_000_000,
        2_350_000, 1_900_000, 2_400_000, 2_550_000, 2_100_000,
        2_600_000, 2_450_000, 2_800_000, 3_150_000,
      ],
    },
    {
      accountId: 'acc-bibit-rdpu',
      balances: [
        22_000_000, 23_100_000, 24_250_000, 25_400_000, 26_600_000,
        27_800_000, 29_050_000, 30_300_000, 31_600_000, 31_750_000,
        33_100_000, 34_450_000, 35_800_000, 37_200_000,
      ],
    },
    {
      accountId: 'acc-stockbit-idx',
      balances: [
        18_500_000, 19_200_000, 20_600_000, 19_900_000, 21_400_000,
        22_800_000, 23_500_000, 25_200_000, 26_900_000, 23_400_000,
        25_600_000, 27_400_000, 28_900_000, 30_600_000,
      ],
    },
    {
      accountId: 'acc-jenius-usd',
      balances: [
        11_200_000, 11_400_000, 11_750_000, 12_100_000, 12_500_000,
        12_900_000, 13_300_000, 13_750_000, 14_200_000, 14_050_000,
        14_600_000, 15_100_000, 15_650_000, 16_200_000,
      ],
    },
    {
      accountId: 'acc-sbr-bond',
      balances: [
        30_000_000, 30_000_000, 30_000_000, 30_000_000, 30_000_000,
        30_000_000, 30_000_000, 30_000_000, 30_000_000, 30_000_000,
        30_000_000, 30_000_000, 30_000_000, 30_000_000,
      ],
    },
    {
      accountId: 'acc-mandiri-dep',
      balances: [
        25_000_000, 25_090_000, 25_180_000, 25_270_000, 25_360_000,
        25_450_000, 25_540_000, 25_630_000, 25_720_000, 25_810_000,
        25_900_000, 25_990_000, 26_080_000, 26_170_000,
      ],
    },
    {
      accountId: 'acc-antam-gold',
      balances: [
        19_600_000, 19_900_000, 20_300_000, 20_800_000, 21_100_000,
        21_700_000, 22_200_000, 22_850_000, 23_400_000, 23_100_000,
        23_950_000, 24_600_000, 25_350_000, 26_100_000,
      ],
    },
  ];

  const monthDates: ISODate[] = [];
  for (let offset = -13; offset <= 0; offset += 1) {
    monthDates.push(
      offset === 0 ? today : endOfMonth(addMonthsToYearMonth(todayYm, offset)),
    );
  }

  const sampleLatestNotes: Readonly<Record<string, string>> = {
    'acc-bca-tahapan': 'After monthly salary & insurance payment',
    'acc-sbr-bond': 'Coupon credited, matures soon',
  };

  const snapshots: Snapshot[] = [];
  for (const spec of balanceSpecs) {
    for (let i = 0; i < monthDates.length; i += 1) {
      const date = monthDates[i]!;
      const balance = spec.balances[i]!;
      const note =
        i === monthDates.length - 1 ? sampleLatestNotes[spec.accountId] : undefined;
      snapshots.push({
        id: `snap-${spec.accountId}-${date}`,
        accountId: spec.accountId,
        date,
        balance,
        ...(note ? { note } : {}),
      });
    }
  }

  const selfDebtItems: SelfDebtItem[] = [
    {
      id: 'sd-macbook-pro-14',
      name: 'MacBook Pro 14"',
      category: 'Electronics',
      purchasePrice: 28_500_000,
      boughtDate: addMonths(today, -10),
      refreshDate: addMonths(today, 26),
      note: 'Primary work laptop on a 3-year refresh cycle',
    },
    {
      id: 'sd-iphone-16-pro',
      name: 'iPhone 16 Pro',
      category: 'Electronics',
      purchasePrice: 19_800_000,
      boughtDate: addMonths(today, -6),
      refreshDate: addMonths(today, 18),
      note: 'Daily phone on a 2-year refresh cycle',
    },
    {
      id: 'sd-aeron-chair',
      name: 'Herman Miller Aeron Chair',
      category: 'Workspace',
      purchasePrice: 14_400_000,
      boughtDate: addMonths(today, -3),
      refreshDate: addMonths(today, 33),
      note: 'Home office ergonomic chair',
    },
    {
      id: 'sd-sony-xm5',
      name: 'Sony WH-1000XM5',
      category: 'Audio',
      purchasePrice: 4_800_000,
      boughtDate: addMonths(today, -11),
      refreshDate: addMonths(today, 7),
      note: 'Noise-canceling headphones for work & travel',
    },
    {
      id: 'sd-garmin-255',
      name: 'Garmin Forerunner 255',
      category: 'Fitness',
      purchasePrice: 5_400_000,
      boughtDate: addMonths(today, -14),
      refreshDate: addMonths(today, -2),
      note: 'Already paid off — running watch still in daily use',
    },
  ];

  return parseFinerraData({
    schemaVersion: 1,
    meta: {
      revision: 1,
      updatedAt: `${today}T09:00:00.000Z`,
      currency,
    },
    accounts,
    snapshots,
    selfDebtItems,
  });
}
