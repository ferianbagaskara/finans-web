import type {
  AccountBalanceView,
  SelfDebtItemView,
  SelfDebtStatus,
} from './types';

export type SortDirection = 'asc' | 'desc';

export interface SortState<K extends string> {
  key: K;
  direction: SortDirection;
}

export type WealthSortKey = 'account' | 'updatedAt' | 'balance';

export type SelfDebtSortKey =
  | 'item'
  | 'boughtDate'
  | 'price'
  | 'remaining'
  | 'monthlyBurn'
  | 'dailyBurn'
  | 'progress';

/**
 * Cycles sort state: null -> asc -> desc -> null on the same key,
 * or switches directly to asc when clicking a different column.
 */
export function toggleSortState<K extends string>(
  current: SortState<K> | null,
  key: K,
): SortState<K> | null {
  if (!current || current.key !== key) {
    return { key, direction: 'asc' };
  }
  if (current.direction === 'asc') {
    return { key, direction: 'desc' };
  }
  return null;
}

function compareStrings(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: 'base' });
}

export function sortWealthAccounts(
  accounts: readonly AccountBalanceView[],
  sort: SortState<WealthSortKey> | null,
): AccountBalanceView[] {
  const copy = accounts.slice();
  if (!sort) {
    return copy;
  }

  const factor = sort.direction === 'asc' ? 1 : -1;

  return copy.sort((a, b) => {
    if (sort.key === 'account') {
      const diff = compareStrings(a.account.name, b.account.name);
      if (diff !== 0) return diff * factor;
      return a.account.id.localeCompare(b.account.id);
    }

    if (sort.key === 'updatedAt') {
      const aDate = a.updatedAt;
      const bDate = b.updatedAt;
      // Always place accounts without snapshots at the bottom regardless of direction.
      if (aDate === null && bDate === null) {
        return compareStrings(a.account.name, b.account.name);
      }
      if (aDate === null) return 1;
      if (bDate === null) return -1;
      if (aDate !== bDate) {
        return aDate.localeCompare(bDate) * factor;
      }
      return compareStrings(a.account.name, b.account.name);
    }

    // sort.key === 'balance'
    if (a.balance !== b.balance) {
      return (a.balance - b.balance) * factor;
    }
    return compareStrings(a.account.name, b.account.name);
  });
}

export function sortSelfDebtViews(
  views: readonly SelfDebtItemView[],
  sort: SortState<SelfDebtSortKey> | null,
  filter: SelfDebtStatus,
): SelfDebtItemView[] {
  const copy = views.slice();
  if (!sort) {
    return copy.sort((a, b) => {
      if (filter === 'active') {
        if (b.rawMonthlyBurn !== a.rawMonthlyBurn) {
          return b.rawMonthlyBurn - a.rawMonthlyBurn;
        }
        return compareStrings(a.item.name, b.item.name);
      }
      if (b.item.boughtDate !== a.item.boughtDate) {
        return b.item.boughtDate.localeCompare(a.item.boughtDate);
      }
      return compareStrings(a.item.name, b.item.name);
    });
  }

  const factor = sort.direction === 'asc' ? 1 : -1;

  return copy.sort((a, b) => {
    let diff = 0;
    switch (sort.key) {
      case 'item':
        diff = compareStrings(a.item.name, b.item.name);
        break;
      case 'boughtDate':
        diff = a.item.boughtDate.localeCompare(b.item.boughtDate);
        break;
      case 'price':
        diff = a.item.purchasePrice - b.item.purchasePrice;
        break;
      case 'remaining':
        diff = a.remainingAmount - b.remainingAmount;
        break;
      case 'monthlyBurn':
        diff = a.rawMonthlyBurn - b.rawMonthlyBurn;
        break;
      case 'dailyBurn':
        diff = a.rawDailyBurn - b.rawDailyBurn;
        break;
      case 'progress':
        // Monotonic with remaining months.
        diff = a.remainingDays - b.remainingDays;
        break;
    }
    if (diff !== 0) return diff * factor;
    const nameDiff = compareStrings(a.item.name, b.item.name);
    if (nameDiff !== 0) return nameDiff;
    return a.item.id.localeCompare(b.item.id);
  });
}
