'use memo';

import type { RefObject } from 'react';
import { useCallback, useRef, useState } from 'react';
import { useOptionalUnifiedLoggerProvider } from '@rbx/unified-logger/react';
import useImpressionObserver from '@modules/charts-generic/charts/hooks/useImpressionObserver';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import type { TRAQIV2NumericUIMetric } from '../constants/AnalyticsMetricDisplayConfig';
import getAnalyticsMetricDisplayConfig from '../constants/AnalyticsMetricDisplayConfig';
import type { TChartEventLogging } from '../types/ChartEventLogger';
import type GenericRAQIV2ChartProps from '../types/GenericRAQIV2ChartProps';
import computeRAQIV2LoggingMetricOverride from '../utils/computeRAQIV2LoggingMetricOverride';

type OnChartDataUpdated = NonNullable<GenericRAQIV2ChartProps['onChartDataUpdated']>;
type OnChartLoadStateUpdated = NonNullable<GenericRAQIV2ChartProps['onChartLoadStateUpdated']>;

// Observed instead of the chart until it has data, so useImpressionObserver stays idle.
const detachedRef: RefObject<HTMLElement | null> = { current: null };

const isChartReady = (
  { isDataLoading, isResponseFailed, isUserForbidden }: GenericChartState,
  hasEmptyData: boolean,
) => !isDataLoading && !isResponseFailed && !isUserForbidden && !hasEmptyData;

/**
 * Logs `eventLogging.eventNames.chartImpression` once per chart instance, the first time the
 * chart has data and the observer reports intersection for 250ms. Loading, failed, forbidden and empty
 * charts never log, matching the charts removed in DSA-4024, which only mounted Highcharts once
 * data loaded.
 *
 * Attach `chartRef` to the element wrapping the chart and pass both callbacks to the chart. Charts
 * report readiness through `onChartDataUpdated`, or `onChartLoadStateUpdated` if they have no exporter.
 * The legacy observer uses a 0.5 notification threshold but checks `isIntersecting`, so a chart
 * below half visibility can still count. Keep that behavior so the restored series stays comparable.
 */
const useChartImpressionLogger = ({
  universeId,
  metric,
  eventLogging,
  onChartDataUpdated,
  onChartLoadStateUpdated,
}: {
  universeId: number;
  metric: TRAQIV2NumericUIMetric;
  eventLogging?: TChartEventLogging;
  onChartDataUpdated?: OnChartDataUpdated;
  onChartLoadStateUpdated?: OnChartLoadStateUpdated;
}) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const [hasChartData, setHasChartData] = useState(false);
  // Optional so charts still render without a logger provider; they just don't log.
  const unifiedLogger = useOptionalUnifiedLoggerProvider()?.unifiedLogger;
  const { loggingMetricOverride } = getAnalyticsMetricDisplayConfig(metric);
  const loggingMetric = computeRAQIV2LoggingMetricOverride(metric, loggingMetricOverride);

  const handleChartDataUpdated = useCallback<OnChartDataUpdated>(
    (update) => {
      setHasChartData(isChartReady(update.chartState, update.exporter.hasEmptyData));
      onChartDataUpdated?.(update);
    },
    [onChartDataUpdated],
  );
  const handleChartLoadStateUpdated = useCallback<OnChartLoadStateUpdated>(
    (update) => {
      setHasChartData(isChartReady(update.chartState, update.hasEmptyData));
      onChartLoadStateUpdated?.(update);
    },
    [onChartLoadStateUpdated],
  );

  const logImpression = useCallback(() => {
    if (eventLogging) {
      unifiedLogger?.logImpressionEvent({
        eventName: eventLogging.eventNames.chartImpression,
        parameters: {
          universe_id: `${universeId}`,
          metric: loggingMetric,
          chart_context: eventLogging.context,
        },
      });
    }
  }, [eventLogging, loggingMetric, unifiedLogger, universeId]);

  useImpressionObserver(eventLogging && hasChartData ? chartRef : detachedRef, logImpression);

  return {
    chartRef,
    onChartDataUpdated: eventLogging ? handleChartDataUpdated : onChartDataUpdated,
    onChartLoadStateUpdated: eventLogging ? handleChartLoadStateUpdated : onChartLoadStateUpdated,
  };
};

export default useChartImpressionLogger;
