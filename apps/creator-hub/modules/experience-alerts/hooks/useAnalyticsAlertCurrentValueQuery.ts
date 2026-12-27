import { useEffect, useMemo, useState } from 'react';
import { RAQIV2DateRangeType } from '@rbx/creator-analytics/configured';
import { useFlag } from '@rbx/flags';
import { isAnalyticsAlertCurrentValueQueryMigrationEnabled } from '@generated/flags/creatorAnalytics';
import { getCurrentDate, subMinutes } from '@modules/charts-generic/utils/dateUtils';
import { ChartResourceType } from '@modules/clients/analytics/analyticsRAQIShared';
import { useAnalyticsRequestEligibility } from '@modules/experience-analytics-shared/context/AnalyticsRequestEligibilityContext';
import { useRAQIV2ExecutionScope } from '@modules/experience-analytics-shared/hooks/useRAQIV2ExecutionScope';
import useRAQIV2Query from '@modules/experience-analytics-shared/hooks/useRAQIV2Query';
import useRAQIV2Request from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import type { RAQIV2RequestResult } from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import type { RAQIV2UIQueryRequest } from '@modules/experience-analytics-shared/types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import { isAnalyticsAbortError } from '@modules/experience-analytics-shared/utils/isAnalyticsAbortError';
import { isRAQIV2LoadingException } from '@modules/experience-analytics-shared/utils/RAQIV2InternalException';
import { getAlertGranularityStepMinutes } from '../constants/alertFormConstants';
import type { AnalyticsAlertDetail } from '../constants/types';

const MINUTE_MS = 60_000;

// The current minute's metrics aren't ingested yet, so query slightly in the
// past to avoid empty datapoints in the current-value column. Mirrors the
// offset used by `PerformanceRealtimeCard`'s `metricStatsTime`.
const METRIC_STATS_OFFSET_MINUTES = 2;

type RetainedCurrentValue = {
  identity: string;
  data: RAQIV2QueryResponses;
};

/**
 * Fetches the latest data point for an alert's metric/filter/breakdown at a
 * single timestamp `METRIC_STATS_OFFSET_MINUTES` in the past. Used by
 * `ActiveAlertCurrentValueCell` to render the "Current Value" column.
 * Returns one `RAQIV2MetricValue` per breakdown combination.
 *
 * Refreshes on a fixed cadence equal to the alert's granularity step (1 min
 * for 1-min alerts, 5 min for 5-min alerts, …) so the value stays current
 * without a page reload. The tick is listed as a `useMemo` dep so each
 * interval fire re-derives the `timeSpec` and triggers a refetch downstream.
 *
 * When the migration flag is on, the TanStack Query hook replaces its key on every
 * tick, which leaves no data while the new minute loads. The last displayed
 * value is kept for the same alert and execution scope (user, environment,
 * build, route) and dropped as soon as any of those change.
 */
export default function useAnalyticsAlertCurrentValueQuery(
  alert: AnalyticsAlertDetail,
): Pick<RAQIV2RequestResult, 'data' | 'isDataLoading'> {
  const { alertId, universeId, metric, filter, breakdown, granularity } = alert;
  const stepMinutes = getAlertGranularityStepMinutes(granularity);
  const { ready: isMigrationFlagReady, value: isMigrationEnabled } = useFlag(
    isAnalyticsAlertCurrentValueQueryMigrationEnabled,
  );
  const { isEligible } = useAnalyticsRequestEligibility();
  const canFetch = isEligible && isMigrationFlagReady;
  const isNativeActive = canFetch && isMigrationEnabled;
  const scope = useRAQIV2ExecutionScope(canFetch);

  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!canFetch) {
      return undefined;
    }
    const id = setInterval(() => setTick((n) => n + 1), stepMinutes * MINUTE_MS);
    return () => clearInterval(id);
  }, [canFetch, stepMinutes]);

  const request = useMemo<RAQIV2UIQueryRequest>(() => {
    // Re-read the clock on polling ticks and when deferred fetching becomes active.
    void tick;
    void canFetch;
    const queryTime = subMinutes(getCurrentDate(), METRIC_STATS_OFFSET_MINUTES);
    return {
      resource: { type: ChartResourceType.Universe, id: universeId },
      metric,
      granularity,
      breakdown,
      filter,
      timeSpec: {
        rangeType: RAQIV2DateRangeType.Custom,
        startTime: queryTime,
        endTime: queryTime,
      },
    };
  }, [universeId, metric, granularity, breakdown, filter, tick, canFetch]);

  // Everything except the polling timestamp: a change here is a different value, not a refresh.
  const identity = useMemo(
    () => JSON.stringify({ alertId, universeId, metric, granularity, breakdown, filter, scope }),
    [alertId, universeId, metric, granularity, breakdown, filter, scope],
  );

  // Both hooks run every render to keep hook order stable; only the selected one fetches.
  const legacyResult = useRAQIV2Request(request, undefined, false, canFetch && !isMigrationEnabled);
  const queryResult = useRAQIV2Query(request, undefined, { enabled: isNativeActive });

  const [legacyDataIdentity, setLegacyDataIdentity] = useState<string>();
  const [retained, setRetained] = useState<RetainedCurrentValue>();
  const isCancelled = isAnalyticsAbortError(queryResult.error);
  const isResourceLoading = isRAQIV2LoadingException(queryResult.error);
  const isQueryFailed = queryResult.isError && !isCancelled && !isResourceLoading;
  const retainedData = retained?.identity === identity ? retained.data : undefined;
  const displayedData =
    isQueryFailed || isCancelled ? undefined : (queryResult.data ?? retainedData);

  // Retention is written during render, so a same-render identity change never shows the old value.
  if (!isNativeActive || isQueryFailed || isCancelled) {
    if (retained !== undefined) {
      setRetained(undefined);
    }
  } else if (displayedData !== undefined) {
    if (retained?.identity !== identity || retained.data !== displayedData) {
      setRetained({ identity, data: displayedData });
    }
  } else if (retained !== undefined && retained.identity !== identity) {
    setRetained(undefined);
  }

  if (!canFetch) {
    return { data: null, isDataLoading: true };
  }
  if (!isMigrationEnabled) {
    const { data, isDataLoading, isResponseFailed } = legacyResult;
    // The legacy hook retains its last response during replacement requests.
    const hasCurrentData =
      data !== null && !isResponseFailed && (!isDataLoading || legacyDataIdentity === identity);
    if (hasCurrentData && legacyDataIdentity !== identity) {
      setLegacyDataIdentity(identity);
    }
    return { data: hasCurrentData ? data : null, isDataLoading };
  }
  return {
    data: displayedData ?? null,
    isDataLoading:
      isCancelled || isResourceLoading || queryResult.isPending || queryResult.isFetching,
  };
}
