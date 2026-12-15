import type { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import { getComparisonRange as getCoreComparisonRange } from '@rbx/creator-analytics/core';
import type { TExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import type { ComparisonOverlay } from '../types/RAQIV2ChartSpec';

export type ComparisonRangeTimeSpec = Pick<
  TExplicitTimeRangeSpec,
  'startTime' | 'endTime' | 'rangeType' | 'snapGranularity'
>;

export const enum FetchComparisonSeriesMode {
  Separate = 'Separate',
  Combined = 'Combined',
}

export type ComparisonRangeSpec = {
  granularity: RAQIV2MetricGranularity;
  relativeOffset?: ComparisonOverlay['relativeOffset'];
  customStartDate?: ComparisonOverlay['customStartDate'];
};

const getComparisonRange = (
  timeSpec: ComparisonRangeTimeSpec,
  granularity: RAQIV2MetricGranularity,
  relativeOffset?: ComparisonOverlay['relativeOffset'],
  customStartDate?: ComparisonOverlay['customStartDate'],
): { comparisonStartDate: Date; comparisonEndDate: Date } =>
  getCoreComparisonRange(timeSpec, granularity, relativeOffset, customStartDate);

export default getComparisonRange;
