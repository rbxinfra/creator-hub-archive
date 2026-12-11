import type { FC } from 'react';
import { useMemo, useState } from 'react';
import { RAQIV2DateRangeType, RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import { Typography } from '@rbx/ui';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { filterNumericChartSummaryItemSpecs } from '@modules/charts-generic/charts/ChartSummaryItem';
import { NumberContext } from '@modules/charts-generic/charts/numberFormatters';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import genericRAQIV2SeriesSummaryAdapter from '@modules/experience-analytics-shared/adapters/genericRAQIV2SeriesSummaryAdapter';
import AnalyticsMetricsOverview from '@modules/experience-analytics-shared/components/AnalyticsMetricsOverview/AnalyticsMetricsOverview';
import DeferredAnalyticsRequestBoundary from '@modules/experience-analytics-shared/components/RAQIV2/layout/DeferredAnalyticsRequestBoundary';
import type { TWatchlistTileStyleConfig } from '@modules/experience-analytics-shared/constants/tileConstants';
import useRAQIV2Request from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import type { RAQIV2RequestResult } from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type RAQIV2ChartSpec from '@modules/experience-analytics-shared/types/RAQIV2ChartSpec';
import { generateAnalyticsNumberFormattingSpec } from '@modules/experience-analytics-shared/utils/analyticsNumberFormattingSpec';
import computeRAQIV2SpecOverride from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';
import { calculateDatesFromRangeType } from '@modules/experience-analytics-shared/utils/dateRangeUtils';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  WatchlistExperienceTileMetricKeyConfig,
  WatchlistExperienceTileMetricKeys,
  WatchlistExperienceTileMetricsOrder,
  WatchlistExperienceTileMetricTranslationKeys,
} from './WatchlistExperienceTileMetrics';

const requestOptions = { fetchTotalSeries: true };

type WatchlistExperienceTileMetricsContentSpec = {
  universeId: number;
  styleConfig: TWatchlistTileStyleConfig;
};

const WatchlistExperienceTileMetricsContent: FC<WatchlistExperienceTileMetricsContentSpec> = ({
  universeId,
  styleConfig,
}) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const [requestTime] = useState(() => new Date());
  const { startDate, endDate } = useMemo(() => {
    return calculateDatesFromRangeType({
      rangeType: RAQIV2DateRangeType.Last7Days,
      maxEndDate: requestTime,
      minStartDate: requestTime,
    });
  }, [requestTime]);

  const specByKey = useMemo(() => {
    return new Map(
      WatchlistExperienceTileMetricsOrder.map((key) => {
        const { metric, overrides } = WatchlistExperienceTileMetricKeyConfig[key];
        const tableContext: RAQIV2ChartSpec = {
          resource: {
            type: ChartResourceType.Universe,
            id: universeId,
          },
          metric,
          timeSpec: {
            rangeType: RAQIV2DateRangeType.Last7Days,
            startTime: startDate,
            endTime: endDate,
          },
          // TODO: https://roblox.atlassian.net/browse/DSA-3817
          // use granularity None once we can get comparison date from it
          granularity: RAQIV2MetricGranularity.OneDay,
          // The watchlist tiles shouldn't have a shared time axis since the retention cards are shifted
          timeAxisBounds: null,
        };
        return [key, computeRAQIV2SpecOverride({ ...tableContext }, overrides ?? {})];
      }),
    );
  }, [endDate, startDate, universeId]);

  const getSpec = (key: WatchlistExperienceTileMetricKeys): RAQIV2ChartSpec => {
    const spec = specByKey.get(key);
    if (!spec) {
      throw new Error(`Watchlist spec not found for key: ${key}`);
    }
    return spec;
  };
  // Keep hook calls fixed while each metric owns its request and refresh.
  const dau = useRAQIV2Request(getSpec(WatchlistExperienceTileMetricKeys.dau), requestOptions);
  const newUsers = useRAQIV2Request(
    getSpec(WatchlistExperienceTileMetricKeys.newUsers),
    requestOptions,
  );
  const playtime = useRAQIV2Request(
    getSpec(WatchlistExperienceTileMetricKeys.averagePlaytimePerDau),
    requestOptions,
  );
  const retention = useRAQIV2Request(
    getSpec(WatchlistExperienceTileMetricKeys.d1Retention),
    requestOptions,
  );
  const revenue = useRAQIV2Request(
    getSpec(WatchlistExperienceTileMetricKeys.dailyRevenue),
    requestOptions,
  );
  const results: Record<WatchlistExperienceTileMetricKeys, RAQIV2RequestResult> = {
    [WatchlistExperienceTileMetricKeys.dau]: dau,
    [WatchlistExperienceTileMetricKeys.newUsers]: newUsers,
    [WatchlistExperienceTileMetricKeys.averagePlaytimePerDau]: playtime,
    [WatchlistExperienceTileMetricKeys.d1Retention]: retention,
    [WatchlistExperienceTileMetricKeys.dailyRevenue]: revenue,
  };
  const resultList = WatchlistExperienceTileMetricsOrder.map((key) => results[key]);

  // A query-path refetch without data clears its 403 until it settles, so keep each 403 for its
  // request while it refetches. Any other outcome or a replacement request clears it, as on the
  // legacy path. Latch only settled 403s: a legacy replacement still reports its predecessor's.
  const [forbiddenRequestIdentities, setForbiddenRequestIdentities] = useState<
    (RAQIV2RequestResult['requestIdentity'] | null)[]
  >(() => WatchlistExperienceTileMetricsOrder.map(() => null));
  const nextForbiddenRequestIdentities = resultList.map((result, index) =>
    (result.isUserForbidden && !result.isDataLoading) ||
    (result.isDataLoading && forbiddenRequestIdentities[index] === result.requestIdentity)
      ? result.requestIdentity
      : null,
  );
  if (
    nextForbiddenRequestIdentities.some(
      (identity, index) => identity !== forbiddenRequestIdentities[index],
    )
  ) {
    setForbiddenRequestIdentities(nextForbiddenRequestIdentities);
  }
  const isUserForbidden = nextForbiddenRequestIdentities.some((identity) => identity !== null);
  const isDataLoading = resultList.some((result) => result.isDataLoading);
  const [settledRequestIdentities, setSettledRequestIdentities] = useState<
    RAQIV2RequestResult['requestIdentity'][]
  >([]);
  const hasSettledRequests =
    settledRequestIdentities.length === resultList.length &&
    resultList.every((result, index) => result.requestIdentity === settledRequestIdentities[index]);

  // Hide every value until each request's first outcome settles, so one 403 can hide the whole
  // tile before any other metric appears. Same-key refetches (e.g. a reconnect refetch of a failed
  // metric) keep their identity and don't re-arm this gate; a replacement request does.
  if (!isDataLoading && !isUserForbidden && !hasSettledRequests) {
    setSettledRequestIdentities(resultList.map((result) => result.requestIdentity));
  }
  const isInitialLoading = isDataLoading && !hasSettledRequests;

  const metricValues = Array.from(specByKey.entries()).map(([key, spec]) => {
    const result = results[key];
    const responses =
      isInitialLoading || result.isDataLoading || result.isResponseFailed ? null : result.data;
    const summaries = filterNumericChartSummaryItemSpecs(
      genericRAQIV2SeriesSummaryAdapter({
        responses: responses ?? {
          response: null,
        },
        spec,
        translationDependencies,
      }),
    );

    return {
      metricKey: key,
      metricTitle: translationDependencies.translate(
        WatchlistExperienceTileMetricTranslationKeys[key],
      ),
      value: {
        value: responses && summaries.length ? summaries[0].value : null,
        comparisonChipSpec:
          responses && summaries.length ? summaries[0].comparisonChipSpec : undefined,
        analyticsFormattingSpec: generateAnalyticsNumberFormattingSpec({
          metric: spec.metric,
          context: NumberContext.CardSummary,
        }),
      },
    };
  });

  if (isUserForbidden) {
    return (
      <EmptyGrid>
        <Typography
          color='secondary'
          align='center'
          variant='body2'
          data-testid='forbidden-permission'>
          {translationDependencies.translate(
            translationKey(
              'Message.ExperienceNoAnalyticsPermission',
              TranslationNamespace.Analytics,
            ),
          )}
        </Typography>
      </EmptyGrid>
    );
  }

  return <AnalyticsMetricsOverview metrics={metricValues} styleConfig={styleConfig} />;
};

const WatchlistExperienceTileMetricsContentV2: FC<WatchlistExperienceTileMetricsContentSpec> = (
  props,
) => (
  <DeferredAnalyticsRequestBoundary>
    <WatchlistExperienceTileMetricsContent {...props} />
  </DeferredAnalyticsRequestBoundary>
);

export default WatchlistExperienceTileMetricsContentV2;
