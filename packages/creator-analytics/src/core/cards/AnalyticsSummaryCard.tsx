import React, { type FC, type ReactNode, useMemo } from 'react';
import { Badge, Icon, Tooltip, TooltipTrigger, clsx } from '@rbx/foundation-ui';
import {
  computeCoreChartSummarySpecs,
  ingestCoreComparisonSeries,
  ingestCoreTimeSeries,
  summarizeCoreSeriesValue,
} from '../adapters/seriesIngestionAdapter';
import type { AnalyticsQueryGatewayPeriodSummary, CoreQueryFilter } from '../client/gatewayClient';
import {
  CoreNumberContext,
  CoreNumberIcon,
  formatCoreNumberWithSpec,
  generateCoreMetricNumberFormattingSpec,
  percentageCoreFormattingSpec,
} from '../formatters/numberFormatters';
import { useHostPendingTranslation, useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import { useCoreChartPresentation } from '../host/useCoreChartPresentation';
import { useCoreAnalyticsQuery } from '../query/useCoreAnalyticsQuery';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  CoreChartSummaryType,
  type TranslationDescriptor,
  type CoreCompoundSingleMetricSummaryType,
  type DimensionMetadata,
  type MetricMetadata,
} from '../types/metadata';
import type { AnalyticsChartResource, AnalyticsGranularity } from '../types/protocol';
import { getComparisonRange, type CoreComparisonRangeTimeSpec } from '../utils/comparisonRange';
import { TOP_N_OTHER_BREAKDOWN_VALUE } from '../utils/dimensionRenderer';

const NO_DATA_SYMBOL = '—';
const EMPTY_BREAKDOWN: readonly string[] = [];
const EMPTY_DIMENSION_META: Readonly<Record<string, DimensionMetadata>> = {};

export type CoreComparisonChipDisplay = {
  readonly formattedPercentage: string;
  readonly isUp: boolean;
  readonly isGood: boolean;
  readonly tooltip?: string;
};

export type AnalyticsSummaryCardShellProps = {
  readonly label: string;
  readonly tooltip?: string;
  readonly value: string;
  readonly showRobuxIcon?: boolean;
  readonly thumbnailUrl?: string;
  readonly secondaryLabel?: string;
  readonly subtitle?: string;
  readonly comparisonChip?: CoreComparisonChipDisplay;
  readonly isLoading?: boolean;
  readonly isError?: boolean;
  readonly isForbidden?: boolean;
  readonly fullWidth?: boolean;
  readonly truncateLabelWithTooltip?: boolean;
  readonly className?: string;
};

export const AnalyticsSummaryCardShell: FC<AnalyticsSummaryCardShellProps> = ({
  label,
  tooltip,
  value,
  showRobuxIcon = false,
  thumbnailUrl,
  secondaryLabel,
  subtitle,
  comparisonChip,
  isLoading = false,
  isError = false,
  isForbidden = false,
  fullWidth = false,
  truncateLabelWithTooltip = false,
  className,
}) => {
  const labelNode = (
    <span
      className={clsx(
        'text-title-small content-default',
        truncateLabelWithTooltip && 'text-truncate-end',
      )}>
      {label}
    </span>
  );

  return (
    <div
      data-testid='analytics-summary-card'
      className={clsx(
        'flex flex-col justify-between gap-small padding-medium radius-medium bg-surface-100 stroke-standard stroke-default min-width-0',
        fullWidth ? 'width-full' : 'min-width-[180px]',
        className,
      )}>
      <div
        data-testid='summary-card-title-row'
        className='flex items-center gap-xsmall min-width-0'>
        {truncateLabelWithTooltip ? (
          <Tooltip title={tooltip ?? label} position='top-center'>
            <TooltipTrigger asChild>{labelNode}</TooltipTrigger>
          </Tooltip>
        ) : (
          labelNode
        )}
        {tooltip && !truncateLabelWithTooltip ? (
          <Tooltip title={tooltip} position='top-center'>
            <TooltipTrigger asChild>
              <span className='inline-flex items-center cursor-pointer'>
                <Icon name='icon-regular-circle-i' size='Small' />
              </span>
            </TooltipTrigger>
          </Tooltip>
        ) : null}
      </div>

      {isLoading ? (
        <output className='flex items-center height-800'>
          <div className='height-500 width-2000 radius-small bg-surface-300' />
        </output>
      ) : isError || isForbidden ? (
        <div className='text-heading-medium content-muted'>{NO_DATA_SYMBOL}</div>
      ) : (
        <div className='flex flex-col gap-xxsmall min-width-0'>
          <div className='flex wrap items-baseline gap-small'>
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={secondaryLabel ?? label}
                className='size-600 radius-small object-cover'
              />
            ) : null}
            <span className='inline-flex items-center gap-xxsmall text-heading-medium content-emphasis'>
              {showRobuxIcon ? <Icon name='icon-filled-robux' size='Small' /> : null}
              <span>{value}</span>
            </span>
            {comparisonChip ? <AnalyticsSummaryComparisonChip chip={comparisonChip} /> : null}
          </div>
          {secondaryLabel ? (
            <span className='text-body-small content-default text-truncate-end'>
              {secondaryLabel}
            </span>
          ) : null}
          {subtitle ? <span className='text-body-small content-muted'>{subtitle}</span> : null}
        </div>
      )}
    </div>
  );
};

export const AnalyticsSummaryComparisonChip: FC<{
  readonly chip: CoreComparisonChipDisplay;
}> = ({ chip }) => {
  const badge = (
    <Badge
      label={chip.formattedPercentage}
      variant={chip.isGood ? 'Success' : 'Neutral'}
      shape='Box'
      icon={chip.isUp ? 'icon-regular-arrow-large-up' : 'icon-regular-arrow-large-down'}
    />
  );

  if (!chip.tooltip) {
    return badge;
  }

  return (
    <Tooltip title={chip.tooltip} position='right-center'>
      <TooltipTrigger asChild>{badge}</TooltipTrigger>
    </Tooltip>
  );
};

export type AnalyticsMetricSummaryCardProps = {
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly dimensionMetaById?: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly summaryType: CoreCompoundSingleMetricSummaryType;
  readonly labelOverride?: string;
  readonly tooltipOverride?: string;
  readonly subtitle?: string;
  readonly truncateLabelWithTooltip?: boolean;
  readonly fullWidth?: boolean;
  readonly unavailableValue?: string;
  readonly showComparisonChip?: boolean;
  readonly periodSummaryOverride?: AnalyticsQueryGatewayPeriodSummary;
  readonly enabled?: boolean;
};

export const AnalyticsMetricSummaryCard: FC<AnalyticsMetricSummaryCardProps> = ({
  resource,
  metricMeta,
  dimensionMetaById = EMPTY_DIMENSION_META,
  timeSpec,
  granularity,
  filter,
  limit,
  summaryType,
  labelOverride,
  tooltipOverride,
  subtitle,
  truncateLabelWithTooltip,
  fullWidth,
  unavailableValue,
  showComparisonChip = false,
  periodSummaryOverride,
  enabled = true,
}) => {
  const { locale, translate, rendererDeps, isLuobu } = useCoreChartPresentation();
  const pendingTranslate = useHostPendingTranslation();
  const isUnavailable = unavailableValue !== undefined;

  const supportsPeriodSummary =
    summaryType.type === CoreChartSummaryType.Average && metricMeta.supportsPeriodSummary;

  const query = useCoreAnalyticsQuery({
    resource,
    metricMeta,
    dimensionMetaById,
    timeSpec,
    granularity,
    filter,
    limit,
    fetchTotalSeries: true,
    fetchComparison: showComparisonChip ? {} : undefined,
    comparisonRetentionDays: metricMeta.retentionDurationDays,
    fetchPeriodSummary: supportsPeriodSummary && periodSummaryOverride === undefined,
    enabled: enabled && !isUnavailable,
  });

  const summarySpecs = useMemo(() => {
    if (isUnavailable || !query.data) {
      return [];
    }
    const ingested = ingestCoreTimeSeries({
      granularity,
      window: query.effectiveTimeSpec,
      result: query.data.response ?? undefined,
      metricMeta,
      breakdownDimensions: EMPTY_BREAKDOWN,
      dimensionMetadataById: dimensionMetaById,
      rendererDeps,
    });
    const fetchComparison = query.effectiveComparison;
    const comparisonWindow = fetchComparison
      ? getComparisonRange(
          query.effectiveTimeSpec,
          fetchComparison.granularity,
          fetchComparison.relativeOffset,
          fetchComparison.customStartDate,
        )
      : undefined;
    const rawComparison =
      fetchComparison && comparisonWindow
        ? ingestCoreComparisonSeries({
            granularity,
            mainSeries: ingested,
            comparisonResult: query.data.comparisonResponse,
            metricMeta,
            dimensionMetadataById: dimensionMetaById,
            rendererDeps,
            alignment: 'end',
            mainStartTimeMs: query.effectiveTimeSpec.startTime.getTime(),
            comparisonStartTimeMs: comparisonWindow.comparisonStartDate.getTime(),
            comparisonEndTimeMs: comparisonWindow.comparisonEndDate.getTime(),
          }).rawComparison
        : [];

    return computeCoreChartSummarySpecs({
      isLuobu,
      series: ingested,
      comparisonSeries: rawComparison,
      metricMeta,
      granularity,
      summaryTypes: [summaryType],
      filter,
      startTime: query.effectiveTimeSpec.startTime,
      endTime: query.effectiveTimeSpec.endTime,
      comparisonStartTime: comparisonWindow?.comparisonStartDate,
      comparisonEndTime: comparisonWindow?.comparisonEndDate,
      periodSummary: periodSummaryOverride ?? query.data.periodSummary,
      comparisonPeriodSummary: query.data.comparisonPeriodSummary,
      locale,
      translate: (descriptor, params) => translate(descriptor, params),
      tPendingTranslation: pendingTranslate,
    });
  }, [
    dimensionMetaById,
    query.effectiveComparison,
    filter,
    granularity,
    isUnavailable,
    locale,
    isLuobu,
    metricMeta,
    pendingTranslate,
    periodSummaryOverride,
    query.data,
    rendererDeps,
    summaryType,
    query.effectiveTimeSpec,
    translate,
  ]);

  const firstSpec = summarySpecs[0];
  const label = labelOverride ?? firstSpec?.description ?? translate(metricMeta.localizedName);
  const tooltip = tooltipOverride ?? firstSpec?.tooltip;
  const displayValue = isUnavailable
    ? unavailableValue
    : (firstSpec?.summaryValue ?? NO_DATA_SYMBOL);

  const chip: CoreComparisonChipDisplay | undefined =
    showComparisonChip && firstSpec?.comparisonChipSpec
      ? {
          formattedPercentage: firstSpec.comparisonChipSpec.formattedLabel,
          isUp: firstSpec.comparisonChipSpec.isUp,
          isGood: firstSpec.comparisonChipSpec.isGood,
          tooltip: firstSpec.comparisonChipSpec.tooltip,
        }
      : undefined;

  return (
    <AnalyticsSummaryCardShell
      label={label}
      tooltip={tooltip}
      value={displayValue}
      showRobuxIcon={!isUnavailable && firstSpec?.startSummaryIcon === 'icon-filled-robux'}
      subtitle={subtitle}
      comparisonChip={chip}
      isLoading={!isUnavailable && query.isDataLoading}
      isError={!isUnavailable && query.isResponseFailed}
      isForbidden={!isUnavailable && query.isUserForbidden}
      fullWidth={fullWidth}
      truncateLabelWithTooltip={truncateLabelWithTooltip}
    />
  );
};

export type CoreItemSummaryMetadata = {
  readonly name: string;
  readonly thumbnailUrl?: string;
};

export type AnalyticsItemSummaryCardProps = {
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly itemDimensionId: string;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly summaryType: CoreCompoundSingleMetricSummaryType;
  readonly getItemMetadata?: (itemId: string) => CoreItemSummaryMetadata | undefined;
  readonly labelOverride?: string;
  readonly tooltipOverride?: string;
  readonly fullWidth?: boolean;
  readonly enabled?: boolean;
};

export const AnalyticsItemSummaryCard: FC<AnalyticsItemSummaryCardProps> = ({
  resource,
  metricMeta,
  itemDimensionId,
  dimensionMetaById,
  timeSpec,
  granularity,
  filter,
  limit,
  summaryType,
  getItemMetadata,
  labelOverride,
  tooltipOverride,
  fullWidth,
  enabled = true,
}) => {
  const host = useOptionalAnalyticsHost();
  const thumbnailUrlsMap = host?.entityMaps.thumbnailUrlsMap;
  const { locale, translate, rendererDeps, isLuobu } = useCoreChartPresentation();

  const query = useCoreAnalyticsQuery({
    resource,
    metricMeta,
    dimensionMetaById,
    timeSpec,
    granularity,
    breakdown: [itemDimensionId],
    filter,
    limit,
    enabled,
  });

  const formattingSpec = useMemo(
    () =>
      generateCoreMetricNumberFormattingSpec({
        isLuobu,
        metricMeta,
        context: CoreNumberContext.CardSummary,
        filter,
      }),
    [filter, metricMeta, isLuobu],
  );

  const topItem = useMemo(() => {
    if (!query.data) {
      return null;
    }
    const breakdownSeries = ingestCoreTimeSeries({
      granularity,
      window: query.effectiveTimeSpec,
      result: query.data.response ?? undefined,
      metricMeta,
      breakdownDimensions: [itemDimensionId],
      dimensionMetadataById: dimensionMetaById,
      rendererDeps,
    }).filter(
      (s) => !s.isTotalSeries && s.breakdownValues[0]?.value !== TOP_N_OTHER_BREAKDOWN_VALUE,
    );
    if (breakdownSeries.length === 0) {
      return null;
    }

    let bestSeries = breakdownSeries[0];
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const candidate of breakdownSeries) {
      const val = summarizeCoreSeriesValue(candidate, summaryType);
      const numericScore = typeof val === 'number' && Number.isFinite(val) ? val : null;
      if (numericScore !== null && numericScore > bestScore) {
        bestScore = numericScore;
        bestSeries = candidate;
      }
    }

    const summarySpecs = computeCoreChartSummarySpecs({
      isLuobu,
      series: [{ ...bestSeries, isTotalSeries: true }],
      metricMeta,
      granularity,
      summaryTypes: [summaryType],
      filter,
      startTime: query.effectiveTimeSpec.startTime,
      endTime: query.effectiveTimeSpec.endTime,
      locale,
      translate: (descriptor) => translate(descriptor),
    });
    const rawId = bestSeries.breakdownValues[0]?.value ?? bestSeries.name;

    return {
      itemName: getItemMetadata?.(rawId)?.name ?? bestSeries.name ?? rawId,
      thumbnailUrl: getItemMetadata?.(rawId)?.thumbnailUrl ?? thumbnailUrlsMap?.get(rawId),
      formattedValue: summarySpecs[0]?.summaryValue ?? NO_DATA_SYMBOL,
    };
  }, [
    dimensionMetaById,
    filter,
    getItemMetadata,
    granularity,
    itemDimensionId,
    locale,
    isLuobu,
    metricMeta,
    query.data,
    rendererDeps,
    summaryType,
    thumbnailUrlsMap,
    query.effectiveTimeSpec,
    translate,
  ]);

  return (
    <AnalyticsSummaryCardShell
      label={labelOverride ?? translate(metricMeta.localizedName)}
      tooltip={tooltipOverride ?? translate(metricMeta.localizedDescription)}
      value={topItem?.formattedValue ?? NO_DATA_SYMBOL}
      showRobuxIcon={Boolean(topItem) && formattingSpec.icon === CoreNumberIcon.Robux}
      secondaryLabel={topItem?.itemName}
      thumbnailUrl={topItem?.thumbnailUrl}
      isLoading={query.isDataLoading}
      isError={query.isResponseFailed}
      isForbidden={query.isUserForbidden}
      fullWidth={fullWidth}
    />
  );
};

export type AnalyticsTopBreakdownSummaryCardProps = {
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly breakdownDimensionId: string;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly labelOverride?: string;
  readonly tooltipOverride?: string;
  readonly fullWidth?: boolean;
  readonly enabled?: boolean;
};

export const AnalyticsTopBreakdownSummaryCard: FC<AnalyticsTopBreakdownSummaryCardProps> = ({
  resource,
  metricMeta,
  breakdownDimensionId,
  dimensionMetaById,
  timeSpec,
  granularity,
  filter,
  limit,
  labelOverride,
  tooltipOverride,
  fullWidth,
  enabled = true,
}) => {
  const { locale, translate, rendererDeps } = useCoreChartPresentation();

  const query = useCoreAnalyticsQuery({
    resource,
    metricMeta,
    dimensionMetaById,
    timeSpec,
    granularity,
    breakdown: [breakdownDimensionId],
    filter,
    limit,
    enabled,
  });

  const topShare = useMemo(() => {
    if (!query.data) {
      return null;
    }
    const series = ingestCoreTimeSeries({
      granularity,
      window: query.effectiveTimeSpec,
      result: query.data.response ?? undefined,
      metricMeta,
      breakdownDimensions: [breakdownDimensionId],
      dimensionMetadataById: dimensionMetaById,
      rendererDeps,
    }).filter((s) => !s.isTotalSeries);
    if (series.length === 0) {
      return null;
    }
    const totals = series.map((s) => ({
      name: s.name,
      rawValue: s.breakdownValues[0]?.value,
      sum: s.dataPoints.reduce<number>((acc, [, v]) => acc + (v ?? 0), 0),
    }));
    totals.sort((a, b) => b.sum - a.sum);
    const grandTotal = totals.reduce((acc, item) => acc + item.sum, 0);
    const top = totals.find((item) => item.rawValue !== TOP_N_OTHER_BREAKDOWN_VALUE) ?? totals[0];
    if (!top || grandTotal <= 0) {
      return null;
    }
    // A series cap can omit groups even when the gateway's row-truncation flag is false.
    // The returned groups still have a leader, but their sum is not a population denominator.
    return {
      name: top.name,
      shareFormatted:
        limit === undefined
          ? formatCoreNumberWithSpec(top.sum / grandTotal, percentageCoreFormattingSpec, {
              locale,
              translate,
            })
          : undefined,
    };
  }, [
    breakdownDimensionId,
    dimensionMetaById,
    locale,
    granularity,
    limit,
    query.effectiveTimeSpec,
    metricMeta,
    query.data,
    rendererDeps,
    translate,
  ]);

  return (
    <AnalyticsSummaryCardShell
      label={labelOverride ?? translate(metricMeta.localizedName)}
      tooltip={tooltipOverride}
      value={topShare?.name ?? NO_DATA_SYMBOL}
      secondaryLabel={topShare?.shareFormatted}
      isLoading={query.isDataLoading}
      isError={query.isResponseFailed}
      isForbidden={query.isUserForbidden}
      fullWidth={fullWidth}
    />
  );
};

export type AnalyticsMetricSummaryItemProps = {
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly dimensionMetaById?: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly summaryType: CoreCompoundSingleMetricSummaryType;
  readonly label?: string;
  readonly labelDescriptor?: TranslationDescriptor;
  readonly showComparisonChip?: boolean;
  readonly variant?: 'default' | 'compact';
  readonly enabled?: boolean;
  readonly extraAction?: ReactNode;
};

export const AnalyticsMetricSummaryItem: FC<AnalyticsMetricSummaryItemProps> = ({
  resource,
  metricMeta,
  dimensionMetaById = EMPTY_DIMENSION_META,
  timeSpec,
  granularity,
  filter,
  limit,
  summaryType,
  label,
  labelDescriptor,
  showComparisonChip = false,
  variant = 'default',
  enabled = true,
  extraAction,
}) => {
  const { locale, translate, rendererDeps, isLuobu } = useCoreChartPresentation();

  const query = useCoreAnalyticsQuery({
    resource,
    metricMeta,
    dimensionMetaById,
    timeSpec,
    granularity,
    filter,
    limit,
    fetchTotalSeries: true,
    fetchComparison: showComparisonChip ? {} : undefined,
    comparisonRetentionDays: metricMeta.retentionDurationDays,
    fetchPeriodSummary:
      summaryType.type === CoreChartSummaryType.Average && metricMeta.supportsPeriodSummary,
    enabled,
  });

  const pendingTranslation = useHostPendingTranslation();
  const spec = useMemo(() => {
    if (!query.data) {
      return undefined;
    }
    const series = ingestCoreTimeSeries({
      granularity,
      window: query.effectiveTimeSpec,
      result: query.data.response ?? undefined,
      metricMeta,
      breakdownDimensions: EMPTY_BREAKDOWN,
      dimensionMetadataById: dimensionMetaById,
      rendererDeps,
    });
    const fetchComparison = query.effectiveComparison;
    const comparisonWindow = fetchComparison
      ? getComparisonRange(
          query.effectiveTimeSpec,
          fetchComparison.granularity,
          fetchComparison.relativeOffset,
          fetchComparison.customStartDate,
        )
      : undefined;
    const rawComparison =
      fetchComparison && comparisonWindow
        ? ingestCoreComparisonSeries({
            granularity,
            mainSeries: series,
            comparisonResult: query.data.comparisonResponse,
            metricMeta,
            dimensionMetadataById: dimensionMetaById,
            rendererDeps,
            alignment: 'end',
            mainStartTimeMs: query.effectiveTimeSpec.startTime.getTime(),
            comparisonStartTimeMs: comparisonWindow.comparisonStartDate.getTime(),
            comparisonEndTimeMs: comparisonWindow.comparisonEndDate.getTime(),
          }).rawComparison
        : [];

    return computeCoreChartSummarySpecs({
      isLuobu,
      series,
      comparisonSeries: rawComparison,
      metricMeta,
      granularity,
      summaryTypes: [summaryType],
      filter,
      startTime: query.effectiveTimeSpec.startTime,
      endTime: query.effectiveTimeSpec.endTime,
      comparisonStartTime: comparisonWindow?.comparisonStartDate,
      comparisonEndTime: comparisonWindow?.comparisonEndDate,
      periodSummary: query.data.periodSummary,
      comparisonPeriodSummary: query.data.comparisonPeriodSummary,
      locale,
      translate: (descriptor, params) => translate(descriptor, params),
      tPendingTranslation: pendingTranslation,
    })[0];
  }, [
    dimensionMetaById,
    query.effectiveComparison,
    filter,
    granularity,
    pendingTranslation,
    locale,
    isLuobu,
    metricMeta,
    query.data,
    rendererDeps,
    summaryType,
    query.effectiveTimeSpec,
    translate,
  ]);

  const resolvedLabel =
    label ??
    (labelDescriptor ? translate(labelDescriptor) : undefined) ??
    spec?.description ??
    translate({
      key: metricMeta.localizedName.key,
      namespace: metricMeta.localizedName.namespace ?? ANALYTICS_TRANSLATION_NAMESPACE,
    });

  return (
    <div
      className={clsx(
        'flex flex-col min-width-0',
        variant === 'compact' ? 'gap-none' : 'gap-xxsmall',
      )}>
      <span className='text-caption-large content-default'>{resolvedLabel}</span>
      {query.isDataLoading ? (
        <output className='height-500 width-1600 radius-small bg-surface-300' />
      ) : (
        <div className='flex items-baseline gap-xsmall'>
          <span
            className={clsx(
              'inline-flex items-center gap-xxsmall content-emphasis',
              variant === 'compact' ? 'text-title-large' : 'text-heading-small',
            )}>
            {spec?.startSummaryIcon === 'icon-filled-robux' ? (
              <Icon name='icon-filled-robux' size='Small' />
            ) : null}
            <span>{spec?.summaryValue ?? NO_DATA_SYMBOL}</span>
          </span>
          {showComparisonChip && spec?.comparisonChipSpec ? (
            <AnalyticsSummaryComparisonChip
              chip={{
                formattedPercentage: spec.comparisonChipSpec.formattedLabel,
                isUp: spec.comparisonChipSpec.isUp,
                isGood: spec.comparisonChipSpec.isGood,
                tooltip: spec.comparisonChipSpec.tooltip,
              }}
            />
          ) : null}
          {extraAction != null ? <span className='[display:contents]'>{extraAction}</span> : null}
        </div>
      )}
    </div>
  );
};

type SummaryCardProps =
  | ({ readonly cardType: 'Metric' } & AnalyticsMetricSummaryCardProps)
  | ({ readonly cardType: 'Item' } & AnalyticsItemSummaryCardProps)
  | ({ readonly cardType: 'TopBreakdown' } & AnalyticsTopBreakdownSummaryCardProps);

/** Both configured and server-authored shells select the same core card. */
export const AnalyticsSummaryCardByType: FC<SummaryCardProps> = (props) => {
  switch (props.cardType) {
    case 'Item':
      return <AnalyticsItemSummaryCard {...props} />;
    case 'TopBreakdown':
      return <AnalyticsTopBreakdownSummaryCard {...props} />;
    case 'Metric':
      return <AnalyticsMetricSummaryCard {...props} />;
    default: {
      const exhaustive: never = props;
      throw new Error(`Unknown summary card ${String(exhaustive)}`);
    }
  }
};
