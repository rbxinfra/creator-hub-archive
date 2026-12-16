import type { FC } from 'react';
import { useMemo, useState } from 'react';
import { useFlag } from '@rbx/flags';
import { Typography } from '@rbx/ui';
import { isRaqiv2RequestQueryEnabled } from '@generated/flags/creatorAnalytics';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { filterNumericChartSummaryItemSpecs } from '@modules/charts-generic/charts/ChartSummaryItem';
import { NumberContext } from '@modules/charts-generic/charts/numberFormatters';
import genericRAQIV2SeriesSummaryAdapter from '@modules/experience-analytics-shared/adapters/genericRAQIV2SeriesSummaryAdapter';
import AnalyticsMetricsOverview from '@modules/experience-analytics-shared/components/AnalyticsMetricsOverview/AnalyticsMetricsOverview';
import AnalyticsQueryRetry from '@modules/experience-analytics-shared/components/AnalyticsQueryRetry';
import DeferredAnalyticsRequestBoundary from '@modules/experience-analytics-shared/components/RAQIV2/layout/DeferredAnalyticsRequestBoundary';
import type { TWatchlistTileStyleConfig } from '@modules/experience-analytics-shared/constants/tileConstants';
import {
  getLatestMappedAnalyticsQueryErrors,
  mappedAnalyticsQueryResultToGenericChartState,
} from '@modules/experience-analytics-shared/hooks/analyticsQueryResultAdapters';
import type { AnalyticsQueryRetryState } from '@modules/experience-analytics-shared/hooks/analyticsQueryTypes';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { generateAnalyticsNumberFormattingSpec } from '@modules/experience-analytics-shared/utils/analyticsNumberFormattingSpec';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useLegacyWatchlistMetrics from './useLegacyWatchlistMetrics';
import useWatchlistMetricsQuery from './useWatchlistMetricsQuery';
import {
  getWatchlistMetricSpecs,
  getWatchlistMetricsRange,
  type WatchlistExperienceTileMetricKeys,
  WatchlistExperienceTileMetricsOrder,
  WatchlistExperienceTileMetricTranslationKeys,
  type WatchlistMetricSpecs,
} from './WatchlistExperienceTileMetrics';

type WatchlistExperienceTileMetricsContentSpec = {
  universeId: number;
  styleConfig: TWatchlistTileStyleConfig;
};

type WatchlistMetricsViewProps = Pick<WatchlistExperienceTileMetricsContentSpec, 'styleConfig'> & {
  specByKey: WatchlistMetricSpecs;
  responsesByKey?: ReadonlyMap<WatchlistExperienceTileMetricKeys, RAQIV2QueryResponses | null>;
  isUserForbidden?: boolean;
  retry?: AnalyticsQueryRetryState;
};

const WatchlistMetricsView: FC<WatchlistMetricsViewProps> = ({
  styleConfig,
  specByKey,
  responsesByKey,
  isUserForbidden,
  retry,
}) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const metricValues = useMemo(() => {
    return WatchlistExperienceTileMetricsOrder.map((key) => {
      const spec = specByKey[key];
      const responses = responsesByKey?.get(key);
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
  }, [responsesByKey, specByKey, translationDependencies]);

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

  return (
    <>
      {retry && <AnalyticsQueryRetry {...retry} />}
      {/* Both tile sizes have fixed heights. Four tighter gaps make room for the retry row. */}
      <AnalyticsMetricsOverview
        metrics={metricValues}
        styleConfig={
          retry
            ? {
                ...styleConfig,
                metricsLayoutSpacing: Math.max(0, styleConfig.metricsLayoutSpacing - 1),
              }
            : styleConfig
        }
      />
    </>
  );
};

const MappedWatchlistMetrics: FC<
  WatchlistExperienceTileMetricsContentSpec & { requestTime: Date }
> = ({ universeId, styleConfig, requestTime }) => {
  const { metricsQuery, specByKey } = useWatchlistMetricsQuery(universeId, requestTime);
  const { isResponseFailed } = mappedAnalyticsQueryResultToGenericChartState(metricsQuery);
  const { data, queryIdentity, refresh, isRefreshing } = metricsQuery;
  const { errorsById, requestError, hasForbidden } =
    getLatestMappedAnalyticsQueryErrors(metricsQuery);
  // Keep a forbidden result hidden while the same query retries, even if the retry clears its error.
  const [forbiddenIdentity, setForbiddenIdentity] = useState<typeof queryIdentity | null>(null);
  const isUserForbidden =
    hasForbidden ||
    (forbiddenIdentity === queryIdentity &&
      (metricsQuery.status === 'pending' || metricsQuery.isRefreshing));
  const nextForbiddenIdentity = isUserForbidden ? queryIdentity : null;
  if (nextForbiddenIdentity !== forbiddenIdentity) {
    setForbiddenIdentity(nextForbiddenIdentity);
  }

  // A failed metric must show a placeholder even when the shared query retains old data.
  const responsesByKey = useMemo(
    () =>
      new Map(
        Array.from(data, ([key, response]) => [
          key,
          requestError || errorsById.has(key) ? null : response,
        ]),
      ),
    [data, errorsById, requestError],
  );
  const retry = useMemo(
    () => (isResponseFailed ? { refresh, isRefreshing } : undefined),
    [isResponseFailed, refresh, isRefreshing],
  );
  return (
    <WatchlistMetricsView
      styleConfig={styleConfig}
      specByKey={specByKey}
      responsesByKey={responsesByKey}
      isUserForbidden={isUserForbidden}
      retry={retry}
    />
  );
};

type LegacyWatchlistMetricsProps = Pick<WatchlistMetricsViewProps, 'styleConfig' | 'specByKey'>;

const LegacyWatchlistMetrics: FC<LegacyWatchlistMetricsProps> = (props) => {
  const { isUserForbidden, responsesByKey } = useLegacyWatchlistMetrics(props.specByKey);
  return (
    <WatchlistMetricsView
      {...props}
      responsesByKey={responsesByKey}
      isUserForbidden={isUserForbidden}
    />
  );
};

const WatchlistExperienceTileMetricsContent: FC<WatchlistExperienceTileMetricsContentSpec> = (
  props,
) => {
  const { universeId, styleConfig } = props;
  const flag = useFlag(isRaqiv2RequestQueryEnabled);
  const [requestTime] = useState(() => new Date());
  const legacySpecs = useMemo(
    () => getWatchlistMetricSpecs({ universeId, ...getWatchlistMetricsRange(requestTime) }),
    [universeId, requestTime],
  );

  // Mount just one request path, and wait for the flag before mounting either one.
  if (!flag.ready) {
    return <WatchlistMetricsView specByKey={legacySpecs} styleConfig={styleConfig} />;
  }
  if (flag.value) {
    return <MappedWatchlistMetrics {...props} requestTime={requestTime} />;
  }
  return <LegacyWatchlistMetrics specByKey={legacySpecs} styleConfig={styleConfig} />;
};

const WatchlistExperienceTileMetricsContentV2: FC<WatchlistExperienceTileMetricsContentSpec> = (
  props,
) => (
  <DeferredAnalyticsRequestBoundary>
    <WatchlistExperienceTileMetricsContent {...props} />
  </DeferredAnalyticsRequestBoundary>
);

export default WatchlistExperienceTileMetricsContentV2;
