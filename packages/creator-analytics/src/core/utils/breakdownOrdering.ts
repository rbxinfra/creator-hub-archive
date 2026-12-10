import type { AnalyticsQueryGatewayAPIBreakdownValue } from '../client/gatewayClient';
import type { DimensionMetadata, DimensionSortOrderConfig } from '../types/metadata';
import { AnalyticsBreakdownValueOrder, AnalyticsDimensionValueType } from '../types/protocol';
import { getDimensionPresetValues, getUnsupportedDimensionFilterValues } from './dimensionValues';

const NOT_FOUND_INDEX = -1;

export const compareOptionalBreakdownValue = (
  a: string | undefined,
  b: string | undefined,
): number => {
  if (a === undefined && b === undefined) {
    return 0;
  }
  if (a === undefined) {
    return 1;
  }
  if (b === undefined) {
    return NOT_FOUND_INDEX;
  }
  return a.localeCompare(b);
};

export type CoreDimensionSortFunction = (
  a: { readonly dimension?: string; readonly value?: string } | undefined,
  b: { readonly dimension?: string; readonly value?: string } | undefined,
) => number;

export type CoreBreakdownOrderingItem = {
  readonly isTotalSeries: boolean;
  readonly breakdownValues: readonly {
    readonly dimension?: string;
    readonly value?: string;
    readonly displayValue?: string;
  }[];
};

export const dimensionAlphabeticalSort: CoreDimensionSortFunction = (a, b) =>
  compareOptionalBreakdownValue(a?.value, b?.value);

export const makePartialOrderSortFunction = ({
  ordering,
  remainingSort,
  onUnsupportedRemainingSort,
}: {
  readonly ordering: readonly string[];
  readonly remainingSort?: AnalyticsBreakdownValueOrder;
  readonly onUnsupportedRemainingSort?: (message: string) => void;
}): CoreDimensionSortFunction => {
  return (a, b) => {
    const aValue = a?.value;
    const bValue = b?.value;
    if (aValue === undefined || bValue === undefined) {
      return compareOptionalBreakdownValue(aValue, bValue);
    }

    const aIndex = ordering.indexOf(aValue);
    const bIndex = ordering.indexOf(bValue);
    const aInOrdering = aIndex !== NOT_FOUND_INDEX;
    const bInOrdering = bIndex !== NOT_FOUND_INDEX;

    if (aInOrdering && bInOrdering) {
      return aIndex - bIndex;
    }
    if (aInOrdering) {
      return NOT_FOUND_INDEX;
    }
    if (bInOrdering) {
      return 1;
    }

    switch (remainingSort) {
      case AnalyticsBreakdownValueOrder.SortByValueAlphabetically:
        return dimensionAlphabeticalSort(a, b);
      case AnalyticsBreakdownValueOrder.SortBySum: {
        onUnsupportedRemainingSort?.(
          'SortBySum is not supported for partial ordering yet, implement it later',
        );
        return 0;
      }
      case AnalyticsBreakdownValueOrder.Unsorted:
      case undefined:
        return 0;
      default: {
        const exhaustiveCheck: never = remainingSort;
        throw new Error(`Unknown remaining sort ${String(exhaustiveCheck)}`);
      }
    }
  };
};

type NonSumUnorderedConfig = Exclude<
  DimensionSortOrderConfig,
  typeof AnalyticsBreakdownValueOrder.Unsorted | typeof AnalyticsBreakdownValueOrder.SortBySum
>;

const makeValueComparator = (
  config: NonSumUnorderedConfig,
  onUnsupportedRemainingSort?: (message: string) => void,
): CoreDimensionSortFunction =>
  config === AnalyticsBreakdownValueOrder.SortByValueAlphabetically
    ? dimensionAlphabeticalSort
    : makePartialOrderSortFunction({
        ordering: config.completeOrder ?? config.partialOrder ?? [],
        remainingSort: config.remainingSort,
        onUnsupportedRemainingSort,
      });

const findBreakdownValue = <TDimension extends string>(
  item: CoreBreakdownOrderingItem,
  dimension: TDimension,
): string | undefined =>
  item.breakdownValues.find((breakdownValue) => breakdownValue.dimension === dimension)?.value;

/** Totals of each dimension value across every non-total item, keyed in first-appearance order. */
const sumByValue = <TDimension extends string, TItem extends CoreBreakdownOrderingItem>(
  items: readonly TItem[],
  dimension: TDimension,
  getAggregateValue: (item: TItem) => number,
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
const orderDimensionValues = <TDimension extends string, TItem extends CoreBreakdownOrderingItem>(
  items: readonly TItem[],
  dimension: TDimension,
  ordering: DimensionSortOrderConfig,
  getAggregateValue: ((item: TItem) => number) | undefined,
  onUnsupportedRemainingSort?: (message: string) => void,
): string[] => {
  if (ordering === AnalyticsBreakdownValueOrder.SortBySum) {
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
  if (ordering === AnalyticsBreakdownValueOrder.Unsorted) {
    return values;
  }
  const compareValues = makeValueComparator(ordering, onUnsupportedRemainingSort);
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
export const makeCoreBreakdownOrderingComparator = <
  TDimension extends string,
  TItem extends CoreBreakdownOrderingItem,
>({
  items,
  dimensions,
  resolveOrdering,
  getAggregateValue,
  onUnsupportedRemainingSort,
}: {
  readonly items: readonly TItem[];
  readonly dimensions: readonly TDimension[];
  readonly resolveOrdering: (dimension: TDimension) => DimensionSortOrderConfig;
  readonly getAggregateValue?: (item: TItem) => number;
  readonly onUnsupportedRemainingSort?: (message: string) => void;
}): ((a: TItem, b: TItem) => number) => {
  const rankers = dimensions.map((dimension) => {
    const orderedValues = orderDimensionValues(
      items,
      dimension,
      resolveOrdering(dimension),
      getAggregateValue,
      onUnsupportedRemainingSort,
    );
    const rankByValue = new Map(orderedValues.map((value, rank) => [value, rank]));
    return (item: TItem) => {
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

export const sortValuesByBreakdownOrdering = (
  values: readonly string[],
  breakdownOrdering: DimensionSortOrderConfig,
  onUnsupportedRemainingSort?: (message: string) => void,
): string[] => {
  if (breakdownOrdering === AnalyticsBreakdownValueOrder.SortBySum) {
    return [...values];
  }
  const completeOrPartialOrder =
    typeof breakdownOrdering === 'string'
      ? []
      : (breakdownOrdering.completeOrder ?? breakdownOrdering.partialOrder ?? []);
  const fallbackSort =
    typeof breakdownOrdering === 'string'
      ? breakdownOrdering
      : (breakdownOrdering.remainingSort ?? AnalyticsBreakdownValueOrder.Unsorted);
  const sortFunction = makePartialOrderSortFunction({
    ordering: completeOrPartialOrder,
    remainingSort: fallbackSort,
    onUnsupportedRemainingSort,
  });
  const toSort = [...values];
  toSort.sort((a, b) => sortFunction({ value: a }, { value: b }));
  return toSort;
};

const getPresetValuesForMeta = (
  meta: Pick<DimensionMetadata, 'values' | 'breakdownOrdering'>,
  onUnsupportedRemainingSort?: (message: string) => void,
): string[] => {
  const rawPresets = getDimensionPresetValues(meta).map((entry) => entry.value);
  return sortValuesByBreakdownOrdering(
    rawPresets,
    meta.breakdownOrdering,
    onUnsupportedRemainingSort,
  );
};

export const getCoreVisibleDimensionOptions = (
  meta: Pick<DimensionMetadata, 'valueType' | 'values' | 'breakdownOrdering'>,
  dataValues: readonly AnalyticsQueryGatewayAPIBreakdownValue[] | undefined,
  {
    onlyFilterSupportedValues = false,
    supportedValues,
    onUnsupportedRemainingSort,
  }: {
    readonly onlyFilterSupportedValues?: boolean;
    readonly supportedValues?: readonly string[];
    readonly onUnsupportedRemainingSort?: (message: string) => void;
  } = {},
): string[] => {
  const applyFilterSupport = (values: readonly string[]): string[] => {
    const denied = onlyFilterSupportedValues
      ? getUnsupportedDimensionFilterValues(meta)
      : undefined;
    return values.filter(
      (value) => !denied?.has(value) && (!supportedValues || supportedValues.includes(value)),
    );
  };

  switch (meta.valueType) {
    case AnalyticsDimensionValueType.DynamicWithPreset:
    case AnalyticsDimensionValueType.Dynamic: {
      const result: string[] = [];
      const seen = new Set<string>();
      if (meta.valueType === AnalyticsDimensionValueType.DynamicWithPreset) {
        const enumOptions = getPresetValuesForMeta(meta, onUnsupportedRemainingSort);
        enumOptions.forEach((preset) => {
          result.push(preset);
          seen.add(preset);
        });
      }

      const dynamicValues: string[] = [];
      dataValues?.forEach((entry) => {
        const option = entry.value;
        if (option && !seen.has(option)) {
          dynamicValues.push(option);
          seen.add(option);
        }
      });
      const toSort = sortValuesByBreakdownOrdering(
        dynamicValues,
        meta.breakdownOrdering,
        onUnsupportedRemainingSort,
      );
      result.push(...toSort);

      return applyFilterSupport(result);
    }
    case AnalyticsDimensionValueType.Enum: {
      return applyFilterSupport(getPresetValuesForMeta(meta, onUnsupportedRemainingSort));
    }
    default: {
      const exhaustiveCheck: never = meta.valueType;
      throw new Error(`What options for dimension value type ${String(exhaustiveCheck)}?`);
    }
  }
};
