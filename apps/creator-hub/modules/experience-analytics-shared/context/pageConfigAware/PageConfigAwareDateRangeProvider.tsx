'use memo';

import type { FC } from 'react';
import React, { useMemo, useCallback } from 'react';
import { resolveConfiguredSurfaceDateRangeState } from '@rbx/creator-analytics/configured';
import { calculateCoreDateRangeBounds } from '@rbx/creator-analytics/core';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import type { AnalyticsDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import AnalyticsQueryDateRangeBundleContext from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import useMetricLatestAvailableTime from '../../hooks/useMetricLatestAvailableTime';
import type { CreatorAnalyticsPageSurfaceConfig } from '../../types/RAQIV2PageConfig';
import { EndDateBehavior } from '../../types/RAQIV2PageConfig';
import getPredefinedComponentMetrics from '../../utils/getPredefinedComponentMetrics';
import { useRawAnalyticsQueryParams } from '../rawQueryParams/RawAnalyticsQueryParamsProvider';

type PageConfigAwareDateRangeProviderProps = {
  children: React.ReactNode;
  config: CreatorAnalyticsPageSurfaceConfig;
};

function buildDateRangeConfig(config: CreatorAnalyticsPageSurfaceConfig) {
  const { timeRangeOptions } = config;
  if (timeRangeOptions.type === 'None' || timeRangeOptions.type === 'singleDay') {
    return undefined;
  }
  return {
    supportedRanges: timeRangeOptions.supportedRanges,
    defaultRange: timeRangeOptions.defaultRange ?? RAQIV2DateRangeType.Last28Days,
    minStartDate: timeRangeOptions.minStartDate,
    maxStartDateOffsetDays: timeRangeOptions.maxStartDateOffsetDays,
    maxRangeDays: timeRangeOptions.maxRangeDays,
  };
}

export const PageConfigAwareDateRangeProvider: FC<PageConfigAwareDateRangeProviderProps> = ({
  children,
  config,
}) => {
  const rawParams = useRawAnalyticsQueryParams();
  const dateRangeConfig = useMemo(() => buildDateRangeConfig(config), [config]);

  const shouldQueryLatestAvailable =
    config.endDateBehavior === EndDateBehavior.LatestAvailableForMetrics;

  const metrics = useMemo(
    () => (shouldQueryLatestAvailable ? config.body.flatMap(getPredefinedComponentMetrics) : []),
    [config.body, shouldQueryLatestAvailable],
  );

  const { data: latestAvailableTime } = useMetricLatestAvailableTime(
    metrics,
    !shouldQueryLatestAvailable,
  );

  const maxEndDateOverride = shouldQueryLatestAvailable ? latestAvailableTime : undefined;
  // Changing the selected preset should reuse the page's pinned clock (and query window).
  const bounds = useMemo(
    () => calculateCoreDateRangeBounds(dateRangeConfig, maxEndDateOverride),
    [dateRangeConfig, maxEndDateOverride],
  );

  const { rangeType, startDate, endDate, minStartDate, maxEndDate } = useMemo(
    () =>
      resolveConfiguredSurfaceDateRangeState({
        rawRangeType: rawParams.rangeType,
        rawMinTime: rawParams.minTime,
        rawMaxTime: rawParams.maxTime,
        dateRangeConfig,
        defaultDateRangeSelection: config.defaultDateRangeSelection,
        bounds,
      }),
    [
      rawParams.rangeType,
      rawParams.minTime,
      rawParams.maxTime,
      dateRangeConfig,
      config.defaultDateRangeSelection,
      bounds,
    ],
  );

  const onChangeRangeType = useCallback(
    (type: RAQIV2DateRangeType) => {
      rawParams.setRangeType(type);
    },
    [rawParams],
  );

  const onChangeDateRangeParams = useCallback(
    (minDate: Date | null, maxDate: Date | null, type: RAQIV2DateRangeType) => {
      rawParams.setDateRangeParams(
        minDate ? minDate.getTime() : null,
        maxDate ? maxDate.getTime() : null,
        type,
      );
    },
    [rawParams],
  );

  const bundle = useMemo<AnalyticsDateRangeBundle>(
    () => ({
      startDate,
      endDate,
      minStartDate,
      maxEndDate,
      rangeType,
      onChangeRangeType,
      onChangeDateRangeParams,
      maxRangeDays: dateRangeConfig?.maxRangeDays,
    }),
    [
      startDate,
      endDate,
      minStartDate,
      maxEndDate,
      rangeType,
      onChangeRangeType,
      onChangeDateRangeParams,
      dateRangeConfig?.maxRangeDays,
    ],
  );

  return (
    <AnalyticsQueryDateRangeBundleContext.Provider value={bundle}>
      {children}
    </AnalyticsQueryDateRangeBundleContext.Provider>
  );
};
