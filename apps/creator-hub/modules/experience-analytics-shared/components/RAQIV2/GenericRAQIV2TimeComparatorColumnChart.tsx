'use memo';

import type { FC } from 'react';
import { useCallback, useEffect, useMemo } from 'react';
import {
  ColumnChart,
  SingleChartCardContainer,
  type AxisType,
  type NonCategoricalSingleColumnSeries,
} from '@rbx/analytics-ui';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TimeComparatorChartExporter from '@modules/charts-generic/charts/exporters/TimeComparatorChartExporter';
import { formatDurationInDay } from '@modules/charts-generic/charts/formatters/timeFormatters';
import { useDownloadAction } from '@modules/charts-generic/charts/GenericChartExportButton';
import { NumberContext } from '@modules/charts-generic/charts/numberFormatters';
import useLocale from '@modules/charts-generic/context/useLocale';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import genericRAQIV2TimeComparatorChartAdapter, {
  formatTimeComparatorDataForColumnChart,
} from '../../adapters/genericRAQIV2TimeComparatorChartAdapter';
import type { ColumnChartConfig } from '../../constants/RAQIV2PredefinedChartConfig';
import getEmptyArray from '../../emptyArray';
import useChartLoadTelemetry from '../../hooks/useChartLoadTelemetry';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import useSuccessfulChartRenderCallback from '../../hooks/useSuccessfulChartRenderCallback';
import useTimeComparatorColumnChartQueries from '../../hooks/useTimeComparatorColumnChartQueries';
import type { GenericRAQIV2TimeComparatorChartProps } from '../../types/GenericRAQIV2ChartProps';
import type { RAQIV2MultiTimeSpecUIQueryRequest } from '../../types/RAQIV2UIQueryRequest';
import formatAnalyticsNumber from '../../utils/analyticsNumberFormatter';
import { getMetricLabelFromMetricLike } from '../../utils/metricLikeSemantics';
import genericChartStateToChartAbnormalState from './genericChartStateToChartAbnormalState';
import useMetricOwnershipWatermarkSlots from './useMetricOwnershipWatermarkSlots';

/**
 * Note: This chart is a work in progress and may be subject to change.  It currently does not support as robust a set of use
 * cases as other RAQIV2 generic charts
 *
 * Column chart that displays data from a set of arbitrary time ranges, overlayed and anchored on the
 * first day.
 *
 * @param spec A RAQIV2 chart spec containing an array of date ranges
 * @param ignoreCache currently must be set to true until caching is set up properly for this chart in the analytics gateway
 * @param chartHeight The chart height in pixels
 * @returns a column chart React component comparing the specified date ranges for the specified metric
 */
const GenericRAQIV2TimeComparatorColumnChart: FC<
  GenericRAQIV2TimeComparatorChartProps & Omit<ColumnChartConfig, 'chartType'>
> = ({
  spec,
  chartConfig,
  ignoreCache,
  chartHeight,
  renderWithoutPeripherals,
  onChartDataUpdated,
  chartBanner,
}) => {
  const ownershipWatermarkSlots = useMetricOwnershipWatermarkSlots(spec);
  const locale = useLocale();
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { translate } = translationDependencies;
  const metricLabel = useMemo(
    () => getMetricLabelFromMetricLike(spec.metric, translationDependencies),
    [spec.metric, translationDependencies],
  );

  const queryRequest: RAQIV2MultiTimeSpecUIQueryRequest = useMemo(() => spec, [spec]);
  const isClientCacheDisabled = ignoreCache ?? false;
  const telemetryTimeSpecs = useMemo(
    () => spec.labeledTimeSpecs.map(({ timeSpec }) => timeSpec),
    [spec.labeledTimeSpecs],
  );
  const telemetryBundle = useChartLoadTelemetry({
    metric: spec.metric,
    componentConfig: chartConfig,
    timeSpecs: telemetryTimeSpecs,
    granularity: spec.granularity,
    resource: spec.resource,
    timeInterval: spec.granularity,
  });

  const {
    orderedData: raqiData,
    isDataLoading,
    isRequestInFlight,
    isResponseFailed,
    isUserForbidden,
    clientCacheStatus,
  } = useTimeComparatorColumnChartQueries(queryRequest, isClientCacheDisabled);

  const semanticRequestIdentity = useMemo(
    () =>
      JSON.stringify([
        spec.labeledTimeSpecs.map(({ timeSpec }) => [
          timeSpec.startTime.getTime(),
          timeSpec.endTime.getTime(),
          timeSpec.snapGranularity,
        ]),
        [...(queryRequest.breakdown ?? [])].sort((a, b) => a.localeCompare(b)),
        [...(queryRequest.filter ?? [])]
          .sort((a, b) => a.dimension.localeCompare(b.dimension))
          .map((filter) => ({
            ...filter,
            values: [...filter.values].sort((a, b) => a.localeCompare(b)),
          })),
        queryRequest.limit,
        queryRequest.granularity,
        queryRequest.resource.id,
        queryRequest.resource.type,
        queryRequest.metric,
      ]),
    [queryRequest, spec.labeledTimeSpecs],
  );

  const requestStatus = useMemo(() => {
    return {
      isDataLoading,
      isRequestInFlight,
      isResponseFailed,
      isUserForbidden,
      clientCacheStatus,
      // This chart already tracks its TanStack fetches independently of the adapter flag.
      requestPath: 'query' as const,
      requestIdentity: semanticRequestIdentity,
    };
  }, [
    clientCacheStatus,
    isDataLoading,
    isRequestInFlight,
    isResponseFailed,
    isUserForbidden,
    semanticRequestIdentity,
  ]);
  const chart = genericRAQIV2TimeComparatorChartAdapter(
    raqiData ?? { response: null },
    spec,
    translationDependencies,
  );
  const { timeAnnotatedSeries: series } = chart;

  const exporter = useMemo(
    () => new TimeComparatorChartExporter(metricLabel, chart, translate, locale),
    [metricLabel, chart, translate, locale],
  );
  useEffect(() => {
    telemetryBundle.handleRAQIV2RequestResult({
      ...requestStatus,
      hasNoData: !requestStatus.isDataLoading && exporter.hasEmptyData,
      isClassificationReady: translationDependencies.ready,
    });
  }, [exporter.hasEmptyData, requestStatus, telemetryBundle, translationDependencies.ready]);
  const handleSuccessfulChartRender = useSuccessfulChartRenderCallback(telemetryBundle, {
    ...requestStatus,
    hasNoData: exporter.hasEmptyData,
    isClassificationReady: translationDependencies.ready,
  });

  const formattedData: {
    series: NonCategoricalSingleColumnSeries<number, number>[];
  } = useMemo(() => formatTimeComparatorDataForColumnChart(series, locale), [locale, series]);

  const tooltipFormatters = useMemo(() => {
    return {
      formatXForPoint: (x: string | number) => formatDurationInDay(x, translationDependencies),
      formatSeriesKeyForPoint: ({ seriesName }: { seriesName: string }) => {
        return seriesName;
      },
      formatSeriesValueForPoint({ y }: { y: number }): string {
        return formatAnalyticsNumber(
          y,
          {
            metric: spec.metric,
            context: NumberContext.DataPoint,
          },
          translationDependencies,
        );
      },
    };
  }, [spec.metric, translationDependencies]);

  // Converts X-axis into format 'Day N.' At the moment, this is the only format we support
  const xAxisFormatter = useCallback(
    ({ value }: { value: string | number }) => {
      return formatDurationInDay(value, translationDependencies);
    },
    [translationDependencies],
  );

  const xAxisType: AxisType = useMemo(
    () => ({
      // This can never be datetime since we're explicitly comparing different datetimes
      type: 'linear',
    }),
    [],
  );

  const downloadAction = useDownloadAction({ kpiType: metricLabel, exporter });

  const abnormalState = useMemo(
    () =>
      genericChartStateToChartAbnormalState({
        state: requestStatus,
        hasNoData: exporter.hasEmptyData,
        translate: translationDependencies.translate,
        tPendingTranslation: translationDependencies.tPendingTranslation,
      }),
    [
      exporter.hasEmptyData,
      requestStatus,
      translationDependencies.translate,
      translationDependencies.tPendingTranslation,
    ],
  );

  const chartComponent = (
    <ColumnChart
      data={formattedData}
      height={chartHeight}
      tooltipFormatters={tooltipFormatters}
      xAxisFormatter={xAxisFormatter}
      xAxisType={xAxisType}
      stacking={false}
      onChartRender={handleSuccessfulChartRender}
      onChartDependencyStatus={telemetryBundle.handleChartDependencyStatus}
    />
  );

  useEffect(() => {
    onChartDataUpdated?.({
      chartState: requestStatus,
      summaryItems: [],
      exporter,
    });
  }, [exporter, onChartDataUpdated, requestStatus]);

  // We use the basic chart card here because the time comparator column chart has no summary spec.
  return renderWithoutPeripherals ? (
    chartComponent
  ) : (
    <SingleChartCardContainer
      titleLabel={translate(translationKey('Heading.Compare', TranslationNamespace.Analytics))}
      downloadAction={downloadAction}
      chartSummarySpecs={getEmptyArray()}
      chartBanner={chartBanner}
      abnormalState={abnormalState}
      slots={ownershipWatermarkSlots}>
      {chartComponent}
    </SingleChartCardContainer>
  );
};

export default GenericRAQIV2TimeComparatorColumnChart;
