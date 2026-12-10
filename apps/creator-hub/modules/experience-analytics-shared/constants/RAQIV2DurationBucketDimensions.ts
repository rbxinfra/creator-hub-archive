import {
  isConfiguredComparisonCompatibleDurationBucketDimension,
  isConfiguredDurationBucketDimension,
  type ConfiguredComparisonCompatibleDurationBucketDimension,
  type ConfiguredDurationBucketDimension,
} from '@rbx/creator-analytics/configured';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { DurationBucketType } from '@modules/charts-generic/charts/types/DurationSplineChartTypes';

export type TDurationBucketDimension = ConfiguredDurationBucketDimension;
export type TComparisonCompatibleDurationBucketDimension =
  ConfiguredComparisonCompatibleDurationBucketDimension;

export const isDurationBucketDimension = isConfiguredDurationBucketDimension;
export const isComparisonCompatibleDurationBucketDimension =
  isConfiguredComparisonCompatibleDurationBucketDimension;

export const DurationBucketDimensionToBucketType: Record<
  TDurationBucketDimension,
  DurationBucketType
> = {
  [RAQIV2Dimension.SessionTimeBucket]: DurationBucketType.SecondsSinceStart,
  [RAQIV2Dimension.ServerAgeBucket]: DurationBucketType.ServerMemoryAge,
  [RAQIV2Dimension.CohortDay]: DurationBucketType.CohortDay,
};
