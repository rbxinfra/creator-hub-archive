import { makeConfiguredBreakdownOrderingComparator } from '@rbx/creator-analytics/configured';
import {
  dimensionAlphabeticalSort as coreDimensionAlphabeticalSort,
  makePartialOrderSortFunction as coreMakePartialOrderSortFunction,
} from '@rbx/creator-analytics/core';
import type {
  RAQIV2BreakdownValueOrder,
  TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';

type DimensionSortFunction = (
  a: RAQIV2BreakdownValue | undefined,
  b: RAQIV2BreakdownValue | undefined,
) => number;

export type BreakdownOrderingItem = {
  isTotalSeries: boolean;
  breakdownValues: RAQIV2BreakdownValue[];
};

export const dimensionAlphabeticalSort: DimensionSortFunction = coreDimensionAlphabeticalSort;

export const makePartialOrderSortFunction = ({
  ordering,
  remainingSort,
}: {
  ordering: readonly string[];
  remainingSort?: RAQIV2BreakdownValueOrder;
}): DimensionSortFunction =>
  coreMakePartialOrderSortFunction({
    ordering,
    remainingSort,
    onUnsupportedRemainingSort: logAnalyticsError,
  });

export const makeBreakdownOrderingComparator = <T extends BreakdownOrderingItem>({
  items,
  dimensions,
  getAggregateValue,
}: {
  items: readonly T[];
  dimensions: readonly TRAQIV2Dimension[];
  getAggregateValue?: (item: T) => number;
}): ((a: T, b: T) => number) =>
  makeConfiguredBreakdownOrderingComparator({
    items,
    dimensions,
    getAggregateValue,
    onUnsupportedRemainingSort: logAnalyticsError,
  });
