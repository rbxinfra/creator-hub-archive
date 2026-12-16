import React, { type FC, type ReactNode, useCallback, useMemo, useState } from 'react';
import {
  AdaptiveDataTable,
  ChartAbnormalStatus,
  SingleChartCardContainer,
  TableStyleMode,
  type AdaptiveDataTableLabels,
  type AdaptiveDataTablePrimitive,
  type AdaptiveDataTableSort,
  type AdaptiveDataTableValueCell,
  type SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import {
  CORE_TIMESTAMP_PSEUDO_DIMENSION,
  summarizeCoreSeriesValue,
  type CoreIngestedSeries,
} from '../adapters/seriesIngestionAdapter';
import type { CoreQueryFilter } from '../client/gatewayClient';
import {
  CoreNumberContext,
  formatCoreNumberWithSpec,
  getCoreFallbackNoDataSeriesValue,
  generateCoreMetricNumberFormattingSpec,
} from '../formatters/numberFormatters';
import { formatCoreTimestampLabel } from '../formatters/timeAndStatusFormatters';
import { useHostPendingTranslation } from '../host/AnalyticsHostProvider';
import { useCoreChartPresentation } from '../host/useCoreChartPresentation';
import { useAnalyticsSurfaceState } from '../state/AnalyticsSurfaceStateScope';
import {
  CoreChartSummaryType,
  type TranslationDescriptor,
  type CoreCompoundSingleMetricSummaryType,
  type DimensionMetadata,
  type MetricMetadata,
} from '../types/metadata';
import {
  AnalyticsFallbackValue,
  AnalyticsMetricValueType,
  type AnalyticsChartResource,
  type AnalyticsGranularity,
} from '../types/protocol';
import type { CoreComparisonRangeTimeSpec } from '../utils/comparisonRange';
import { supportsCoreMetricDimension } from '../utils/metricVariant';
import { getClosestAllowedGranularity } from '../utils/seriesGranularities';
import { useCoreChartData } from './AnalyticsChart';
import { getCoreRequestFailedAbnormalState } from './chartAbnormalState';

const TABLE_NAMESPACE = 'CreatorDashboard.Table';
const ANALYTICS_NAMESPACE = 'CreatorDashboard.Analytics';
const DEFAULT_PAGE_SIZE = 10;
const EMPTY_TABLE_BREAKDOWN: readonly string[] = [];

export type CoreAdaptedTableRow = Record<string, AdaptiveDataTableValueCell> & {
  readonly __rowId__?: never;
};

export type CoreTableRowRecord = {
  readonly id: string;
  readonly cells: Record<string, AdaptiveDataTableValueCell>;
};

export const adaptCoreTableRows = ({
  series,
  metricMeta,
  breakdownDimensions,
  dimensionMetaById,
  granularity,
  summaryType = { type: CoreChartSummaryType.Average },
  filter,
  locale,
  isLuobu = false,
  translate,
}: {
  readonly series: readonly CoreIngestedSeries[];
  readonly metricMeta: MetricMetadata;
  readonly breakdownDimensions: readonly string[];
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly granularity: AnalyticsGranularity;
  readonly summaryType?: CoreCompoundSingleMetricSummaryType;
  readonly filter?: readonly CoreQueryFilter[];
  readonly locale: string;
  readonly isLuobu?: boolean;
  readonly translate: (descriptor: TranslationDescriptor) => string;
}): CoreTableRowRecord[] => {
  if (metricMeta.valueType !== AnalyticsMetricValueType.Numeric || series.length === 0) {
    return [];
  }
  const fallback = getCoreFallbackNoDataSeriesValue(
    metricMeta.noDataFallback ?? AnalyticsFallbackValue.NA,
  );
  const formattingSpec = generateCoreMetricNumberFormattingSpec({
    isLuobu,
    metricMeta,
    context: CoreNumberContext.TableDataPoint,
    filter,
  });

  const metricHeader = translate(metricMeta.localizedName);
  const displayMetricValue = (raw: AdaptiveDataTablePrimitive): string =>
    typeof raw === 'number'
      ? formatCoreNumberWithSpec(raw, formattingSpec, { locale, translate })
      : String(raw);

  if (breakdownDimensions.length === 0) {
    const totalSeries = series.find((s) => s.isTotalSeries) ?? series[0];
    if (!totalSeries) {
      return [];
    }

    const dateHeader = translate({ key: 'Label.Date', namespace: ANALYTICS_NAMESPACE });
    return totalSeries.dataPoints.map(([ts, val]) => ({
      id: `${CORE_TIMESTAMP_PSEUDO_DIMENSION}:${ts}`,
      cells: {
        date: {
          type: 'value',
          header: dateHeader,
          value: ts,
          displayString: (raw) =>
            typeof raw === 'number'
              ? formatCoreTimestampLabel(raw, granularity, locale, true)
              : String(raw),
          sortAriaLabel: dateHeader,
        },
        [metricMeta.id]: {
          type: 'value',
          header: metricHeader,
          value: val ?? fallback,
          align: 'end',
          displayString: displayMetricValue,
          sortAriaLabel: metricHeader,
        },
      },
    }));
  }

  const breakdownSeries = series.filter((s) => !s.isTotalSeries);
  const targetSeries = breakdownSeries.length > 0 ? breakdownSeries : series;

  const primaryDimension = breakdownDimensions[0];
  const dimMeta = dimensionMetaById[primaryDimension];
  const breakdownHeader = dimMeta ? translate(dimMeta.name) : primaryDimension;

  return targetSeries.map((s) => {
    const numericSummary = s.dataPoints.some(([, v]) => v !== null)
      ? summarizeCoreSeriesValue(s, summaryType)
      : fallback;
    return {
      id: s.id,
      cells: {
        breakdown: {
          type: 'value',
          header: breakdownHeader,
          value: s.name,
          sortAriaLabel: breakdownHeader,
        },
        [metricMeta.id]: {
          type: 'value',
          header: metricHeader,
          value: numericSummary,
          align: 'end',
          displayString: displayMetricValue,
          sortAriaLabel: metricHeader,
        },
      },
    };
  });
};

export type AnalyticsTableProps = {
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly summaryType?: CoreCompoundSingleMetricSummaryType;
  readonly pageSize?: number;
  readonly titleOverride?: string;
  readonly tooltipOverride?: string;
  readonly subtitleLabel?: string;
  readonly chartControl?: ReactNode;
  readonly headerActionItems?: SingleChartCardContainerProps['headerActionItems'];
  readonly headerActions?: ReactNode;
  readonly footerContent?: ReactNode;
  readonly tableStyleMode?: TableStyleMode;
  readonly enabled?: boolean;
};

const NumericAnalyticsTable: FC<AnalyticsTableProps> = ({
  resource,
  metricMeta,
  dimensionMetaById,
  timeSpec,
  granularity,
  breakdown = EMPTY_TABLE_BREAKDOWN,
  filter,
  limit,
  summaryType,
  pageSize = DEFAULT_PAGE_SIZE,
  titleOverride,
  tooltipOverride,
  subtitleLabel,
  chartControl,
  headerActionItems,
  headerActions,
  footerContent,
  tableStyleMode = TableStyleMode.Minimal,
  enabled = true,
}) => {
  const { translate, locale, isLuobu } = useCoreChartPresentation();
  const chartData = useCoreChartData({
    preserveMissing: true,
    resource,
    metricMeta,
    dimensionMetaById,
    timeSpec,
    granularity,
    breakdown,
    filter,
    limit,
    enabled,
  });

  const [sort, setSort] = useState<AdaptiveDataTableSort | null>(null);
  const [pageIndex, setPageIndex] = useState(0);

  const allRowRecords = useMemo(
    () =>
      adaptCoreTableRows({
        series: chartData.series,
        metricMeta,
        breakdownDimensions: breakdown,
        dimensionMetaById,
        granularity,
        summaryType,
        filter,
        locale,
        isLuobu,
        translate,
      }),
    [
      breakdown,
      chartData.series,
      dimensionMetaById,
      filter,
      granularity,
      locale,
      isLuobu,
      metricMeta,
      summaryType,
      translate,
    ],
  );

  const sortedRowRecords = useMemo(() => {
    if (!sort) {
      return allRowRecords;
    }
    const copy = [...allRowRecords];
    copy.sort((a, b) => {
      const aVal = a.cells[sort.columnId]?.value;
      const bVal = b.cells[sort.columnId]?.value;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sort.direction === 'ascending' ? aVal - bVal : bVal - aVal;
      }
      const cmp = String(aVal ?? '').localeCompare(String(bVal ?? ''), locale);
      return sort.direction === 'ascending' ? cmp : -cmp;
    });
    return copy;
  }, [allRowRecords, locale, sort]);

  const maxPageIndex = Math.max(0, Math.ceil(sortedRowRecords.length / pageSize) - 1);
  const effectivePageIndex = Math.min(pageIndex, maxPageIndex);

  const pageRecords = useMemo(() => {
    const start = effectivePageIndex * pageSize;
    return sortedRowRecords.slice(start, start + pageSize);
  }, [effectivePageIndex, pageSize, sortedRowRecords]);

  // Build clean rows without extra visible columns by tracking WeakMap row identity
  const { cleanRows, getRowId } = useMemo(() => {
    const idMap = new WeakMap<Record<string, AdaptiveDataTableValueCell>, string>();
    const rows = pageRecords.map((rec) => {
      const rowObj: Record<string, AdaptiveDataTableValueCell> = { ...rec.cells };
      idMap.set(rowObj, rec.id);
      return rowObj;
    });
    return {
      cleanRows: rows,
      getRowId: (row: Record<string, AdaptiveDataTableValueCell>) => idMap.get(row) ?? '',
    };
  }, [pageRecords]);

  const handleSortChange = useCallback((nextSort: AdaptiveDataTableSort | null) => {
    setSort(nextSort);
    setPageIndex(0);
  }, []);

  const labels: AdaptiveDataTableLabels = useMemo(
    () => ({
      loading: translate({ key: 'Label.Loading', namespace: TABLE_NAMESPACE }),
      error: translate({ key: 'Message.RequestFailedTitle', namespace: ANALYTICS_NAMESPACE }),
      emptyState: translate({ key: 'Message.NoDataReturn', namespace: ANALYTICS_NAMESPACE }),
      retry: translate({ key: 'Action.Retry', namespace: TABLE_NAMESPACE }),
      previousPage: translate({ key: 'Action.PreviousPage', namespace: TABLE_NAMESPACE }),
      nextPage: translate({ key: 'Action.NextPage', namespace: TABLE_NAMESPACE }),
      rowsPerPage: translate({ key: 'Label.RowsPerPage', namespace: TABLE_NAMESPACE }),
      page: (idx, size, total = 0) => {
        const start = total === 0 ? 0 : idx * size + 1;
        const end = Math.min((idx + 1) * size, total);
        const numbers = new Intl.NumberFormat(locale);
        return translate(
          { key: 'Label.PageRange', namespace: TABLE_NAMESPACE },
          {
            pageRange: `${numbers.format(start)}-${numbers.format(end)}`,
            totalPageCount: numbers.format(total),
          },
        );
      },
    }),
    [translate, locale],
  );

  const titleLabel = titleOverride ?? translate(metricMeta.localizedName);
  const titleTooltipLabel = tooltipOverride ?? translate(metricMeta.localizedDescription);

  const hasNextPage = (effectivePageIndex + 1) * pageSize < sortedRowRecords.length;

  return (
    <SingleChartCardContainer
      titleLabel={titleLabel}
      titleTooltipLabel={titleTooltipLabel}
      subtitleLabel={subtitleLabel}
      chartSummarySpecs={[]}
      chartControl={chartControl}
      headerActionItems={headerActionItems}
      headerActions={headerActions}
      footerContent={footerContent}
      abnormalState={chartData.abnormalState}>
      {chartData.abnormalState?.status !== ChartAbnormalStatus.NoAccess && (
        // oxlint-disable-next-line typescript/no-deprecated -- core uses the shared adaptive table
        <AdaptiveDataTable
          rows={cleanRows}
          getRowId={getRowId}
          sort={sort}
          onSortChange={handleSortChange}
          navigation={{
            mode: 'pagination',
            pageIndex: effectivePageIndex,
            pageSize,
            totalRowCount: sortedRowRecords.length,
            hasPreviousPage: effectivePageIndex > 0,
            nextCursor: hasNextPage ? String(effectivePageIndex + 1) : null,
            onPreviousPage: () =>
              setPageIndex((prev) => Math.max(0, Math.min(prev, maxPageIndex) - 1)),
            onNextPage: () => setPageIndex((prev) => Math.min(maxPageIndex, prev + 1)),
          }}
          labels={labels}
          isLoading={chartData.isDataLoading}
          tableStyleMode={tableStyleMode}
        />
      )}
    </SingleChartCardContainer>
  );
};

const UnsupportedMetricTable: FC<AnalyticsTableProps> = ({
  metricMeta,
  titleOverride,
  tooltipOverride,
  subtitleLabel,
  chartControl,
  headerActionItems,
  headerActions,
}) => {
  const { translate } = useCoreChartPresentation();
  const pending = useHostPendingTranslation();
  return (
    <SingleChartCardContainer
      titleLabel={titleOverride ?? translate(metricMeta.localizedName)}
      titleTooltipLabel={tooltipOverride ?? translate(metricMeta.localizedDescription)}
      subtitleLabel={subtitleLabel}
      chartControl={chartControl}
      headerActionItems={headerActionItems}
      headerActions={headerActions}
      chartSummarySpecs={[]}
      abnormalState={getCoreRequestFailedAbnormalState(pending)}
    />
  );
};

/** Metadata may come from an external catalog. Reject nonnumeric input before mounting any query. */
export const AnalyticsTable: FC<AnalyticsTableProps> = (props) =>
  props.metricMeta.valueType === AnalyticsMetricValueType.Numeric ? (
    <NumericAnalyticsTable {...props} />
  ) : (
    <UnsupportedMetricTable {...props} />
  );

export type AnalyticsSurfaceTableProps = Omit<
  AnalyticsTableProps,
  'timeSpec' | 'granularity' | 'breakdown' | 'filter'
> & {
  readonly additionalFilters?: readonly CoreQueryFilter[];
  readonly fixedBreakdown?: readonly string[];
};

export const AnalyticsSurfaceTable: FC<AnalyticsSurfaceTableProps> = ({
  metricMeta,
  additionalFilters,
  fixedBreakdown,
  ...rest
}) => {
  const surface = useAnalyticsSurfaceState();

  const timeSpec: CoreComparisonRangeTimeSpec = useMemo(
    () => ({
      startTime: surface.startDate,
      endTime: surface.endDate,
      rangeType: surface.rangeType,
    }),
    [surface.endDate, surface.rangeType, surface.startDate],
  );

  const effectiveBreakdown = useMemo(() => {
    if (fixedBreakdown) {
      return fixedBreakdown;
    }
    return surface.breakdown.filter((dim) => supportsCoreMetricDimension(metricMeta, dim));
  }, [fixedBreakdown, metricMeta, surface.breakdown]);

  const mergedFilter = useMemo(() => {
    const supported = surface.queryFilters.filter((f) =>
      supportsCoreMetricDimension(metricMeta, f.dimension),
    );
    if (!additionalFilters || additionalFilters.length === 0) {
      return supported;
    }
    return [...supported, ...additionalFilters];
  }, [additionalFilters, metricMeta, surface.queryFilters]);

  return (
    <AnalyticsTable
      {...rest}
      metricMeta={metricMeta}
      timeSpec={timeSpec}
      granularity={getClosestAllowedGranularity({
        startDate: surface.startDate,
        endDate: surface.endDate,
        granularity: surface.granularity,
        supportedGranularities: metricMeta.supportedGranularities,
      })}
      breakdown={effectiveBreakdown}
      filter={mergedFilter}
    />
  );
};

export default AnalyticsTable;
