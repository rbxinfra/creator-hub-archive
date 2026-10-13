import type { SortOrder } from '@modules/monetization-shared/table-sort/types';
import type { FreeTrialPass, SortableFreeTrialColumn } from '../types';

type CompareFn = (a: FreeTrialPass, b: FreeTrialPass) => number;

const compareByName: CompareFn = (a, b) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
const compareByTrialEnabled: CompareFn = (a, b) =>
  Number(!!b.isTrialEnabled) - Number(!!a.isTrialEnabled);

const comparators = {
  name: compareByName,
  isTrialEnabled: compareByTrialEnabled,
} as const satisfies Record<SortableFreeTrialColumn, CompareFn>;

export function sortFreeTrialPasses(
  passes: FreeTrialPass[],
  column: SortableFreeTrialColumn | undefined,
  order: SortOrder,
): FreeTrialPass[] {
  if (order === 'default' || column === undefined) {
    return passes;
  }

  const sorted = [...passes].sort(comparators[column]);
  return order === 'desc' ? sorted.toReversed() : sorted;
}
