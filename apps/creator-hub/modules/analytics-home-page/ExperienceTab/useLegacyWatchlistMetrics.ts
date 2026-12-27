import { useMemo, useState } from 'react';
import { useAnalyticsRequestEligibility } from '@modules/experience-analytics-shared/context/AnalyticsRequestEligibilityContext';
import useRAQIV2RequestLegacy from '@modules/experience-analytics-shared/hooks/useRAQIV2RequestLegacy';
import {
  WatchlistExperienceTileMetricKeys as MetricKey,
  WatchlistExperienceTileMetricsOrder,
  type WatchlistMetricSpecs,
} from './WatchlistExperienceTileMetrics';

const requestOptions = { fetchTotalSeries: true };

const getVisibleResponse = (
  { data, isDataLoading, isResponseFailed }: ReturnType<typeof useRAQIV2RequestLegacy>,
  isInitialLoading: boolean,
) => (isInitialLoading || isDataLoading || isResponseFailed ? null : data);

const useLegacyWatchlistMetrics = (specByKey: WatchlistMetricSpecs) => {
  const { isEligible } = useAnalyticsRequestEligibility();
  const dau = useRAQIV2RequestLegacy(specByKey[MetricKey.dau], requestOptions, false, isEligible);
  const newUsers = useRAQIV2RequestLegacy(
    specByKey[MetricKey.newUsers],
    requestOptions,
    false,
    isEligible,
  );
  const playtime = useRAQIV2RequestLegacy(
    specByKey[MetricKey.averagePlaytimePerDau],
    requestOptions,
    false,
    isEligible,
  );
  const retention = useRAQIV2RequestLegacy(
    specByKey[MetricKey.d1Retention],
    requestOptions,
    false,
    isEligible,
  );
  const revenue = useRAQIV2RequestLegacy(
    specByKey[MetricKey.dailyRevenue],
    requestOptions,
    false,
    isEligible,
  );
  const results: Record<MetricKey, ReturnType<typeof useRAQIV2RequestLegacy>> = {
    [MetricKey.dau]: dau,
    [MetricKey.newUsers]: newUsers,
    [MetricKey.averagePlaytimePerDau]: playtime,
    [MetricKey.d1Retention]: retention,
    [MetricKey.dailyRevenue]: revenue,
  };
  const resultList = WatchlistExperienceTileMetricsOrder.map((key) => results[key]);
  type RequestIdentity = (typeof resultList)[number]['requestIdentity'];

  const isUserForbidden = resultList.some(
    (result) => result.isUserForbidden && !result.isDataLoading,
  );
  const isDataLoading = resultList.some((result) => result.isDataLoading);
  const [settledRequestIdentities, setSettledRequestIdentities] = useState<RequestIdentity[]>([]);
  const hasSettledRequests =
    settledRequestIdentities.length === resultList.length &&
    resultList.every((result, index) => result.requestIdentity === settledRequestIdentities[index]);

  // Wait for every metric's first outcome so a late 403 can hide the tile before any value appears.
  if (!isDataLoading && !isUserForbidden && !hasSettledRequests) {
    setSettledRequestIdentities(resultList.map((result) => result.requestIdentity));
  }
  const isInitialLoading = isDataLoading && !hasSettledRequests;
  const dauResponse = getVisibleResponse(dau, isInitialLoading);
  const newUsersResponse = getVisibleResponse(newUsers, isInitialLoading);
  const playtimeResponse = getVisibleResponse(playtime, isInitialLoading);
  const retentionResponse = getVisibleResponse(retention, isInitialLoading);
  const revenueResponse = getVisibleResponse(revenue, isInitialLoading);
  const responsesByKey = useMemo(
    () =>
      new Map([
        [MetricKey.dau, dauResponse],
        [MetricKey.newUsers, newUsersResponse],
        [MetricKey.averagePlaytimePerDau, playtimeResponse],
        [MetricKey.d1Retention, retentionResponse],
        [MetricKey.dailyRevenue, revenueResponse],
      ]),
    [dauResponse, newUsersResponse, playtimeResponse, retentionResponse, revenueResponse],
  );
  return { isUserForbidden, responsesByKey };
};

export default useLegacyWatchlistMetrics;
