import {
  RAQIV2BreakdownValueOrder,
  RAQIV2DimensionDisplayConfig,
} from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import compareOptionalBreakdownValue from './compareOptionalBreakdownValue';

type DimensionSortFunction = (
  a: RAQIV2BreakdownValue | undefined,
  b: RAQIV2BreakdownValue | undefined,
) => number;

type BreakdownOrderingConfig =
  (typeof RAQIV2DimensionDisplayConfig)[TRAQIV2Dimension]['breakdownOrdering'];
type ValueOrderingConfig = Exclude<
  BreakdownOrderingConfig,
  RAQIV2BreakdownValueOrder.Unsorted | RAQIV2BreakdownValueOrder.SortBySum
>;

export type BreakdownOrderingItem = {
  isTotalSeries: boolean;
  breakdownValues: RAQIV2BreakdownValue[];
};

export const dimensionAlphabeticalSort: DimensionSortFunction = (a, b) =>
  compareOptionalBreakdownValue(a?.value, b?.value);

export const makePartialOrderSortFunction = ({
  ordering,
  remainingSort,
}: {
  ordering: readonly string[];
  remainingSort?: RAQIV2BreakdownValueOrder;
}): DimensionSortFunction => {
  return (a, b) => {
    const aValue = a?.value;
    const bValue = b?.value;
    // Values missing from this dimension sort after defined values.
    if (aValue === undefined || bValue === undefined) {
      return compareOptionalBreakdownValue(aValue, bValue);
    }

    const aIndex = ordering.indexOf(aValue);
    const bIndex = ordering.indexOf(bValue);
    const aInOrdering = aIndex !== -1;
    const bInOrdering = bIndex !== -1;

    if (aInOrdering && bInOrdering) {
      return aIndex - bIndex;
    }
    // Only one value is in the ordering array - it comes first
    if (aInOrdering) {
      return -1;
    }
    if (bInOrdering) {
      return 1;
    }

    switch (remainingSort) {
      case RAQIV2BreakdownValueOrder.SortByValueAlphabetically:
        return dimensionAlphabeticalSort(a, b);
      case RAQIV2BreakdownValueOrder.SortBySum: {
        logAnalyticsError(
          'SortBySum is not supported for partial ordering yet, implement it later',
        );
        return 0;
      }
      case RAQIV2BreakdownValueOrder.Unsorted:
      case undefined:
        return 0;
      default: {
        const exhaustiveCheck: never = remainingSort;
        throw new Error(`Unknown remaining sort ${String(exhaustiveCheck)}`);
      }
    }
  };
};

const makeValueComparator = (config: ValueOrderingConfig): DimensionSortFunction =>
  config === RAQIV2BreakdownValueOrder.SortByValueAlphabetically
    ? dimensionAlphabeticalSort
    : makePartialOrderSortFunction({
        ordering: config.completeOrder ?? config.partialOrder ?? [],
        remainingSort: config.remainingSort,
      });

const findBreakdownValue = (item: BreakdownOrderingItem, dimension: TRAQIV2Dimension) =>
  item.breakdownValues.find((breakdownValue) => breakdownValue.dimension === dimension)?.value;

/** Totals of each dimension value across every non-total item, keyed in first-appearance order. */
const sumByValue = <T extends BreakdownOrderingItem>(
  items: readonly T[],
  dimension: TRAQIV2Dimension,
  getAggregateValue: (item: T) => number,
): Map<string, number> => {
  const sums = new Map<string, number>();
  items.forEach((item) => {
    const value = item.isTotalSeries ? undefined : findBreakdownValue(item, dimension);
    if (value !== undefined) {
      sums.set(value, (sums.get(value) ?? 0) + getAggregateValue(item));
    }
  });
  return sums;
};

/**
 * Orders the distinct values of one dimension. Map and Set iteration follow insertion
 * order, so Unsorted keeps first appearance and the other rules stably re-sort it.
 */
const orderDimensionValues = <T extends BreakdownOrderingItem>(
  items: readonly T[],
  dimension: TRAQIV2Dimension,
  getAggregateValue: ((item: T) => number) | undefined,
): string[] => {
  const ordering = RAQIV2DimensionDisplayConfig[dimension].breakdownOrdering;
  if (ordering === RAQIV2BreakdownValueOrder.SortBySum) {
    if (!getAggregateValue) {
      throw new Error(`SortBySum for ${dimension} requires an aggregate value function`);
    }
    return [...sumByValue(items, dimension, getAggregateValue)]
      .sort(([aValue, aSum], [bValue, bSum]) => bSum - aSum || aValue.localeCompare(bValue))
      .map(([value]) => value);
  }
  const values = [
    ...new Set(
      items
        .filter((item) => !item.isTotalSeries)
        .map((item) => findBreakdownValue(item, dimension))
        .filter((value): value is string => value !== undefined),
    ),
  ];
  if (ordering === RAQIV2BreakdownValueOrder.Unsorted) {
    return values;
  }
  const compareValues = makeValueComparator(ordering);
  return values.sort((a, b) => compareValues({ dimension, value: a }, { dimension, value: b }));
};

/**
 * Builds one comparator for breakdown series or rows. Totals come first. Then each item is
 * ranked by its value on every dimension, and the earliest listed dimension that tells two
 * items apart decides, so the first dimension always groups and later ones order within it:
 * - complete/partial order and alphabetical: the value's configured position
 * - SortBySum: the value's total across all items, larger first (ties alphabetical)
 * - Unsorted: the value's first appearance in the input
 * Items missing a dimension rank after items that have it. Full ties keep input order
 * because Array.prototype.sort is stable.
 */
export const makeBreakdownOrderingComparator = <T extends BreakdownOrderingItem>({
  items,
  dimensions,
  getAggregateValue,
}: {
  items: readonly T[];
  dimensions: readonly TRAQIV2Dimension[];
  getAggregateValue?: (item: T) => number;
}): ((a: T, b: T) => number) => {
  const rankers = dimensions.map((dimension) => {
    const orderedValues = orderDimensionValues(items, dimension, getAggregateValue);
    const rankByValue = new Map(orderedValues.map((value, rank) => [value, rank]));
    // Every value present in items is ranked; anything else (missing or unseen) sorts last.
    return (item: T) => {
      const value = findBreakdownValue(item, dimension);
      const rank = value === undefined ? undefined : rankByValue.get(value);
      return rank ?? orderedValues.length;
    };
  });

  return (a, b) => {
    const totalsOrder = Number(b.isTotalSeries) - Number(a.isTotalSeries);
    if (totalsOrder !== 0) {
      return totalsOrder;
    }
    for (const rank of rankers) {
      const rankOrder = rank(a) - rank(b);
      if (rankOrder !== 0) {
        return rankOrder;
      }
    }
    return 0;
  };
};
