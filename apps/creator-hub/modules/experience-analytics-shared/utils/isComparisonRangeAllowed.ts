import {
  LONG_RANGE_COMPARISON_MINIMUM_DAYS,
  isComparisonRangeAllowed as coreIsComparisonRangeAllowed,
} from '@rbx/creator-analytics/core';
import type { TExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import type { ComparisonRangePolicy } from '../types/ComparisonConfig';

export { LONG_RANGE_COMPARISON_MINIMUM_DAYS };

const isComparisonRangeAllowed = (
  timeSpec: TExplicitTimeRangeSpec,
  rangePolicy: ComparisonRangePolicy,
): boolean => coreIsComparisonRangeAllowed(timeSpec, rangePolicy);

export default isComparisonRangeAllowed;
