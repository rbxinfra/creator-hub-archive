import React, {
  type FC,
  type ReactElement,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from 'react';
import { useQueries } from '@tanstack/react-query';
import {
  ChartAbnormalStatus,
  ChartStyleMode,
  ColumnChart,
  OrderedChartColors,
  SeriesDataTypes,
  SingleChartCardContainer,
  TabbedTimeComparatorChartsCardContainer,
  type NonCategoricalSingleColumnSeries,
  type SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import type { AnalyticsQueryGatewayAPIDataPoint, CoreQueryFilter } from '../client/gatewayClient';
import {
  CoreNumberContext,
  formatCoreNumberWithSpec,
  generateCoreMetricNumberFormattingSpec,
} from '../formatters/numberFormatters';
import { buildCoreYAxisConfig } from '../formatters/timeAndStatusFormatters';
import { useHostPendingTranslation, useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import {
  requireAnalyticsGatewayClient,
  useAnalyticsGatewayClient,
} from '../host/useAnalyticsGatewayClient';
import {
  coreChartQueryPolicy,
  isAnalyticsAbortError,
  toCoreAnalyticsQueryError,
  RaqiV2QueryKeyRoot,
} from '../query/queryPolicy';
import { getQuerySourceId } from '../query/querySourceId';
import { buildSnappedTimeSpec } from '../query/queryWindow';
import { planCoreStandardMetric } from '../query/useCoreAnalyticsQuery';
import { useSurfaceQueryReadiness } from '../state/AnalyticsSurfaceStateScope';
import type { TranslationDescriptor, DimensionMetadata, MetricMetadata } from '../types/metadata';
import {
  AnalyticsDateRangeType,
  AnalyticsGranularity,
  type AnalyticsChartResource,
} from '../types/protocol';
import { DAY_MS } from '../utils/time';
import { deriveCoreChartAbnormalState, type CoreChartLoadState } from './chartAbnormalState';

const EMPTY_SUMMARY_SPECS: SingleChartCardContainerProps['chartSummarySpecs'] = [];
const EMPTY_DIMENSION_META: Readonly<Record<string, DimensionMetadata>> = {};

export type CoreLabeledTimeWindowSpec = {
  readonly label?: string;
  readonly startTime: Date;
  readonly endTime: Date;
};

const comparatorPoints = (
  points: readonly AnalyticsQueryGatewayAPIDataPoint[],
  window: CoreLabeledTimeWindowSpec,
  granularity: AnalyticsGranularity,
): Array<[number, number | null]> => {
  const start = window.startTime.getTime();
  const end = window.endTime.getTime();
  const isDaily = granularity === AnalyticsGranularity.OneDay;
  const dated = points.flatMap((point): Array<[number, number | null]> => {
    // Ungrouped responses may contain a single aggregate without a timestamp.
    const ts = point.time
      ? Date.parse(point.time)
      : granularity === AnalyticsGranularity.None
        ? start
        : Number.NaN;
    const offset = (ts - start) / DAY_MS;
    return ts >= start && ts <= end
      ? [[1 + (isDaily ? Math.ceil(offset) : Math.round(offset)), point.value ?? null]]
      : [];
  });
  if (!isDaily || !dated.length) {
    return dated;
  }
  // The host's daily comparator interprets absent days as zero, only through the last observation.
  const values = new Map(dated);
  const lastDay = dated.reduce((max, [day]) => Math.max(max, day), 0);
  return Array.from({ length: lastDay }, (_, index) => {
    const day = index + 1;
    return [day, values.has(day) ? (values.get(day) ?? null) : 0];
  });
};

export type AnalyticsTimeComparatorColumnChartProps = {
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly dimensionMetaById?: Readonly<Record<string, DimensionMetadata>>;
  readonly labeledTimeSpecs: readonly CoreLabeledTimeWindowSpec[];
  readonly granularity: AnalyticsGranularity;
  readonly filter?: readonly CoreQueryFilter[];
  readonly titleLabel?: string;
  readonly titleTooltipLabel?: string;
  readonly chartHeight?: number;
  readonly chartStyleMode?: ChartStyleMode;
  readonly renderWithoutPeripherals?: boolean;
  readonly chartBanner?: SingleChartCardContainerProps['chartBanner'];
  readonly downloadAction?: SingleChartCardContainerProps['downloadAction'];
  readonly slots?: SingleChartCardContainerProps['slots'];
  readonly ignoreCache?: boolean;
  readonly enabled?: boolean;
  readonly onStateUpdated?: (state: {
    readonly chartState: CoreChartLoadState;
    readonly hasEmptyData: boolean;
  }) => void;
};

export const AnalyticsTimeComparatorColumnChart: FC<AnalyticsTimeComparatorColumnChartProps> = ({
  resource,
  metricMeta,
  dimensionMetaById = EMPTY_DIMENSION_META,
  labeledTimeSpecs,
  granularity,
  filter,
  titleLabel,
  titleTooltipLabel,
  chartHeight,
  chartStyleMode = ChartStyleMode.Normal,
  renderWithoutPeripherals = false,
  chartBanner,
  downloadAction,
  slots,
  ignoreCache = false,
  enabled = true,
  onStateUpdated,
}) => {
  const host = useOptionalAnalyticsHost();
  const formatRelativeDayLabel = useCallback(
    (day: number) =>
      host?.translate(
        { key: 'Description.DayNumber', namespace: 'CreatorDashboard.Analytics' },
        { number: String(day) },
      ) ?? String(day),
    [host],
  );
  const isLuobu = host?.isLuobu;
  const locale = host?.locale ?? 'en-US';
  const translate = useCallback(
    (descriptor: TranslationDescriptor) => (host ? host.translate(descriptor) : descriptor.key),
    [host],
  );
  const pendingTranslate = useHostPendingTranslation();

  const client = useAnalyticsGatewayClient();
  const { isActive, isWaitingForDates } = useSurfaceQueryReadiness(
    enabled && resource.isLoading !== true && resource.id > 0,
  );
  const gatewayId = getQuerySourceId(client);
  const windows = useMemo(
    () =>
      labeledTimeSpecs.map((window) =>
        buildSnappedTimeSpec({ ...window, rangeType: AnalyticsDateRangeType.Custom }, granularity),
      ),
    [labeledTimeSpecs, granularity],
  );

  const plan = useMemo(
    () => planCoreStandardMetric({ metricMeta, dimensionMetaById, granularity, filter }),
    [metricMeta, dimensionMetaById, granularity, filter],
  );

  const { chartState, columnSeries } = useQueries({
    subscribed: isActive,
    queries: windows.map((win, idx) => ({
      queryKey: [
        ...RaqiV2QueryKeyRoot,
        'core-time-comparator',
        host?.queryScopeKey ?? null,
        gatewayId,
        { id: resource.id, type: resource.type },
        plan.apiMetric,
        granularity,
        win.startTime.getTime(),
        win.endTime.getTime(),
        plan.filterList,
        plan.validationError?.message,
        idx,
      ] as const,
      enabled: isActive,
      ...coreChartQueryPolicy,
      staleTime: ignoreCache ? 0 : coreChartQueryPolicy.staleTime,
      queryFn: async ({ signal }) => {
        requireAnalyticsGatewayClient(client);
        if (plan.validationError) {
          throw plan.validationError;
        }
        return client.query(
          {
            resource,
            metric: plan.apiMetric,
            granularity,
            startTime: win.startTime,
            endTime: win.endTime,
            filter: plan.filterList,
          },
          signal,
        );
      },
    })),
    combine: (results) => {
      const isDataLoading =
        isWaitingForDates ||
        (isActive &&
          results.some((q) => q.isPending || q.isFetching || isAnalyticsAbortError(q.error)));
      const failedQuery = isActive
        ? results.find((q) => q.isError && !isAnalyticsAbortError(q.error))
        : undefined;
      const state: CoreChartLoadState = {
        isDataLoading,
        isResponseFailed: Boolean(failedQuery),
        isUserForbidden:
          failedQuery && toCoreAnalyticsQueryError(failedQuery.error).kind === 'forbidden',
        error: failedQuery?.error ?? null,
      };
      const series: Array<NonCategoricalSingleColumnSeries<number, number>> = windows.flatMap(
        (win, idx) => {
          const result = results[idx];
          const response = isActive && !result?.isError ? result?.data : undefined;
          const points = comparatorPoints(
            response?.values?.[0]?.dataPoints ?? [],
            win,
            granularity,
          );
          if (points.length === 0) {
            return [];
          }
          const seriesLabel =
            win.label ??
            `${win.startTime.toISOString().slice(0, 10)} – ${win.endTime.toISOString().slice(0, 10)}`;
          return [
            {
              id: `window-${idx}`,
              name: seriesLabel,
              type: SeriesDataTypes.Normal,
              color: OrderedChartColors[idx % OrderedChartColors.length],
              dataPoints: points,
            },
          ];
        },
      );
      return { chartState: state, columnSeries: series };
    },
  });

  const hasEmptyData = columnSeries.length === 0;

  React.useEffect(() => {
    onStateUpdated?.({ chartState, hasEmptyData });
  }, [chartState, hasEmptyData, onStateUpdated]);

  const formattingSpec = useMemo(
    () =>
      generateCoreMetricNumberFormattingSpec({
        isLuobu,
        metricMeta,
        context: CoreNumberContext.DataPoint,
        filter,
      }),
    [filter, metricMeta, isLuobu],
  );

  const yAxisConfig = useMemo(
    () => buildCoreYAxisConfig({ isLuobu, id: 'primary', metricMeta, locale, translate, filter }),
    [filter, locale, metricMeta, translate, isLuobu],
  );

  const abnormalState = useMemo(
    () =>
      deriveCoreChartAbnormalState({
        state: chartState,
        hasNoData: !chartState.isDataLoading && hasEmptyData,
        translate,
        tPendingTranslation: pendingTranslate,
      }),
    [chartState, hasEmptyData, pendingTranslate, translate],
  );

  const chartElement = useMemo(
    () => (
      <ColumnChart
        data={{ series: columnSeries }}
        xAxisType={{ type: 'linear' }}
        xAxisFormatter={({ value }) => formatRelativeDayLabel(Number(value))}
        yAxisConfig={yAxisConfig}
        chartStyleMode={chartStyleMode}
        height={chartHeight}
        tooltipFormatters={{
          formatSeriesKeyForPoint: ({ seriesName }) => seriesName,
          formatSeriesValueForPoint: ({ y }) =>
            formatCoreNumberWithSpec(y, formattingSpec, { locale, translate }),
          formatXForPoint: (x) => formatRelativeDayLabel(Number(x)),
        }}
      />
    ),
    [
      chartHeight,
      chartStyleMode,
      columnSeries,
      formattingSpec,
      locale,
      translate,
      yAxisConfig,
      formatRelativeDayLabel,
    ],
  );

  if (renderWithoutPeripherals) {
    return chartElement;
  }

  return (
    <SingleChartCardContainer
      titleLabel={titleLabel ?? translate(metricMeta.localizedName)}
      titleTooltipLabel={titleTooltipLabel ?? translate(metricMeta.localizedDescription)}
      chartSummarySpecs={EMPTY_SUMMARY_SPECS}
      chartBanner={chartBanner}
      downloadAction={downloadAction}
      abnormalState={abnormalState}
      slots={slots}>
      {chartElement}
    </SingleChartCardContainer>
  );
};

export type CoreTabbedTimeComparatorTabSpec<TTabKey extends string | number = string> = {
  readonly key: TTabKey;
  readonly label: ReactNode;
} & Omit<
  AnalyticsTimeComparatorColumnChartProps,
  'renderWithoutPeripherals' | 'onStateUpdated' | 'titleLabel' | 'titleTooltipLabel'
>;

export type AnalyticsTabbedTimeComparatorChartsProps<TTabKey extends string | number = string> = {
  readonly tabs: readonly CoreTabbedTimeComparatorTabSpec<TTabKey>[];
  readonly titleLabel: string;
  readonly titleTooltipLabel?: string;
  readonly subtitleComponent?: ReactElement | null;
  readonly downloadAction?: SingleChartCardContainerProps['downloadAction'];
  readonly slots?: SingleChartCardContainerProps['slots'];
  readonly ignoreCache?: boolean;
};

export const AnalyticsTabbedTimeComparatorCharts = <TTabKey extends string | number = string>({
  tabs,
  titleLabel,
  titleTooltipLabel,
  subtitleComponent,
  downloadAction,
  slots,
  ignoreCache,
}: AnalyticsTabbedTimeComparatorChartsProps<TTabKey>) => {
  const host = useOptionalAnalyticsHost();
  const translate = useCallback(
    (descriptor: TranslationDescriptor) => (host ? host.translate(descriptor) : descriptor.key),
    [host],
  );
  const pendingTranslate = useHostPendingTranslation();

  const [activeTabKey, setActiveTabKey] = useState<TTabKey>(() => tabs[0]?.key);
  const resolvedActiveTabKey = tabs.some((t) => t.key === activeTabKey)
    ? activeTabKey
    : tabs[0]?.key;

  const [tabStates, setTabStates] = useState<
    ReadonlyMap<
      TTabKey,
      { readonly chartState: CoreChartLoadState; readonly hasEmptyData: boolean }
    >
  >(() => new Map());

  const activeTab = useMemo(
    () => tabs.find((t) => t.key === resolvedActiveTabKey) ?? tabs[0],
    [resolvedActiveTabKey, tabs],
  );

  const handleStateUpdated = useCallback(
    (state: { readonly chartState: CoreChartLoadState; readonly hasEmptyData: boolean }) => {
      if (activeTab === undefined) {
        return;
      }
      setTabStates((prev) => {
        const next = new Map(prev);
        next.set(activeTab.key, state);
        return next;
      });
    },
    [activeTab],
  );

  const tabSpecs = useMemo(
    () =>
      tabs.map((tab) => {
        const recorded = tabStates.get(tab.key);
        const abnormalState = recorded
          ? deriveCoreChartAbnormalState({
              state: recorded.chartState,
              hasNoData: !recorded.chartState.isDataLoading && recorded.hasEmptyData,
              translate,
              tPendingTranslation: pendingTranslate,
            })
          : { status: ChartAbnormalStatus.Loading };
        return {
          key: tab.key,
          label: tab.label,
          abnormalState,
        };
      }),
    [pendingTranslate, tabStates, tabs, translate],
  );

  return (
    <TabbedTimeComparatorChartsCardContainer
      titleLabel={titleLabel}
      titleTooltipLabel={titleTooltipLabel}
      tabSpecs={tabSpecs}
      activeTabKey={resolvedActiveTabKey}
      onActiveTabChanged={(nextKey) => {
        const matched = tabs.find((t) => t.key === nextKey);
        if (matched) {
          setActiveTabKey(matched.key);
        }
      }}
      subtitleComponent={subtitleComponent}
      downloadAction={downloadAction}
      slots={slots}>
      {activeTab ? (
        <AnalyticsTimeComparatorColumnChart
          {...activeTab}
          ignoreCache={ignoreCache ?? activeTab.ignoreCache}
          renderWithoutPeripherals
          onStateUpdated={handleStateUpdated}
        />
      ) : null}
    </TabbedTimeComparatorChartsCardContainer>
  );
};
