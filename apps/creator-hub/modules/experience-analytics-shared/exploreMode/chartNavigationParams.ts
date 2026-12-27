import type { NextRouter } from 'next/router';
import {
  AnalyticsDateRangeType,
  AnalyticsGranularity,
  mergeCoreFiltersIntoQueryParams,
} from '@rbx/creator-analytics/core';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import type { AnalyticsSearchParams } from '@modules/charts-generic/utils/analyticsUrlBuilder';

export enum QueryParamGranularity {
  Weekly = 'Weekly',
  Daily = 'Daily',
  Hourly = 'Hourly',
  Minutely = 'Minutely',
  ThirtyMinutely = 'ThirtyMinutely',
  Cumulative = 'Cumulative',
  Monthly = 'Monthly',
}

export const uiGranularityToQueryGranularity: Record<AnalyticsGranularity, QueryParamGranularity> =
  {
    [AnalyticsGranularity.OneMonth]: QueryParamGranularity.Monthly,
    [AnalyticsGranularity.OneWeek]: QueryParamGranularity.Weekly,
    [AnalyticsGranularity.OneDay]: QueryParamGranularity.Daily,
    [AnalyticsGranularity.OneHour]: QueryParamGranularity.Hourly,
    [AnalyticsGranularity.HalfHour]: QueryParamGranularity.ThirtyMinutely,
    [AnalyticsGranularity.OneMinute]: QueryParamGranularity.Minutely,
    [AnalyticsGranularity.None]: QueryParamGranularity.Cumulative,
  };

/** Both hosts already have resolved filters. Only serialize them, never reapply a preset. */
export const getChartNavigationParams = ({
  metric,
  granularity,
  breakdown = [],
  filter = [],
}: {
  metric: string | null;
  granularity?: AnalyticsGranularity;
  breakdown?: readonly string[];
  filter?: readonly { dimension: string; values: string[] }[];
}): AnalyticsSearchParams => ({
  ...(metric ? { [AnalyticsQueryParams.Metric]: metric } : {}),
  ...(granularity && Object.hasOwn(uiGranularityToQueryGranularity, granularity)
    ? { [AnalyticsQueryParams.Granularity]: uiGranularityToQueryGranularity[granularity] }
    : {}),
  [AnalyticsQueryParams.Breakdown]: [...breakdown],
  ...mergeCoreFiltersIntoQueryParams(filter, {}, []),
});

export const getTimeRangeQueryParamsFromTimeSpec = (
  timeSpec: { rangeType: string; startTime: Date; endTime: Date } | undefined,
): AnalyticsSearchParams | null => {
  if (!timeSpec) {
    return null;
  }
  // Preserve rolling presets. Only custom ranges should snapshot the resolved window.
  if (timeSpec.rangeType && timeSpec.rangeType !== AnalyticsDateRangeType.Custom) {
    return { [AnalyticsQueryParams.RangeType]: timeSpec.rangeType };
  }
  return {
    [AnalyticsQueryParams.RangeType]: AnalyticsDateRangeType.Custom,
    [AnalyticsQueryParams.MinTime]: timeSpec.startTime.getTime().toString(),
    [AnalyticsQueryParams.MaxTime]: timeSpec.endTime.getTime().toString(),
  };
};

export const getReferrerQueryParams = (
  router?: Pick<NextRouter, 'asPath'>,
): AnalyticsSearchParams => {
  if (!router) {
    return {};
  }
  try {
    return { [AnalyticsQueryParams.Referrer]: btoa(router.asPath) };
  } catch {
    // btoa cannot encode non-Latin1 paths.
    return {};
  }
};
