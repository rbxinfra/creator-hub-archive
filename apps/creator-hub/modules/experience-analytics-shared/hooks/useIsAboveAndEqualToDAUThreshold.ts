'use memo';

import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  RAQIV2DateRangeType,
  RAQIV2MetricGranularity,
  RAQIV2Metric,
} from '@rbx/creator-hub-analytics-config';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import makeRAQIV2Request from '../utils/makeRAQIV2Request';
import { snapToLatestStartTime } from '../utils/snapToLatestTimestep';
import { useUniverseAnalyticsRequestGate } from './useAnalyticsPermissions';
import useMetricLatestAvailableTime from './useMetricLatestAvailableTime';

/**
 * Check if the DAU of the universe is above and equal to the threshold.
 * This hook uses the latest available day's DAU to determine if the DAU is above and equal to the threshold.
 * Users the permission lookup denies analytics access are reported as below the threshold without
 * a DAU request, the same result as when the analytics gateway rejects that request with 403.
 * If the lookup fails instead, the DAU is still requested.
 */
const useIsAboveAndEqualToDAUThreshold = (universeId: number, threshold: number) => {
  const { client } = useRAQIV2Client(false);
  const { canRequest: canRequestAnalytics, isDenied: isAnalyticsForbidden } =
    useUniverseAnalyticsRequestGate(universeId, { retryOnMount: false });

  const { data: latestAvailableTime, isPending: isLoadingLatestAvailableTime } =
    useMetricLatestAvailableTime(RAQIV2Metric.DailyActiveUsers);

  const select = useCallback(({ response }: RAQIV2QueryResponses) => {
    return response?.values?.[0]?.dataPoints?.[0]?.value ?? null;
  }, []);

  const { data: DAU, isPending: isLoadingDAU } = useQuery({
    queryKey: ['DAU-latest-single-date', universeId],
    queryFn: async () => {
      if (!latestAvailableTime) {
        throw new Error('Latest available time is required to fetch DAU');
      }
      const singleDate = snapToLatestStartTime(latestAvailableTime, RAQIV2MetricGranularity.OneDay);
      return makeRAQIV2Request(
        {
          metric: RAQIV2Metric.DailyActiveUsers,
          resource: {
            type: ChartResourceType.Universe,
            id: universeId,
          },
          timeSpec: {
            rangeType: RAQIV2DateRangeType.Custom,
            startTime: singleDate,
            endTime: singleDate,
          },
          granularity: RAQIV2MetricGranularity.None,
        },
        client,
      );
    },
    select,
    enabled: canRequestAnalytics && !isLoadingLatestAvailableTime && !!latestAvailableTime,
  });

  return useMemo(
    () => ({
      isAboveAndEqualToDAUThreshold: !!DAU && DAU >= threshold,
      isLoadingDAU: isLoadingLatestAvailableTime || (!isAnalyticsForbidden && isLoadingDAU),
    }),
    [DAU, threshold, isLoadingLatestAvailableTime, isLoadingDAU, isAnalyticsForbidden],
  );
};

export default useIsAboveAndEqualToDAUThreshold;
