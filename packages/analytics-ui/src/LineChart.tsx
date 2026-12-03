import React, { useMemo } from 'react';
import type {
  Chart,
  ChartRenderCallbackFunction,
  Options,
  SeriesAreasplinerangeOptions,
  SeriesSplineOptions,
  SeriesXrangeOptions,
} from 'highcharts';
import { useStableCallback } from '@rbx/react-utilities';
import type { AnnotationProps } from './annotations/WithAnnnotations';
import WithAnnotations from './annotations/WithAnnnotations';
import { createSeriesColorAssigner, useChartColors } from './color';
import { useChartIsInAbnormalState } from './context/ChartIsInAbnormalStateContext';
import type {
  HorizontalBlockTooltipFormatter,
  RangePointFormatterFn,
  SeriesDetailForPointFormatter,
  SeriesKeyForPointFormatter,
  SeriesValueForPointFormatter,
  TooltipMetaTextFormatter,
} from './formatters/tooltipFormatters';
import {
  getHorizontalBlockPointFormatter,
  getRangePointFormatter,
  usePerSeriesTooltipPointFormatter,
} from './formatters/tooltipFormatters';
import GenericSeriesChart from './GenericSeriesChart';
import {
  useAnnotationsOptions,
  useAnnotationsCallback,
} from './highchart-options/annotationsOptions';
import { useLineChartChartOptions } from './highchart-options/chartOptions';
import useLegendTitleAndCreditOptions from './highchart-options/legendCreditAndTitleOptions';
import { useLineChartPlotOptions } from './highchart-options/plotOptions';
import {
  useNarrowWidthResponsiveRulesOptions,
  useSmallHeightResponsiveRulesOptions,
} from './highchart-options/responsiveRulesOptions';
import buildSeriesHorizontalBlocksOptions, {
  centerHorizontalBlocksInTracks,
  getHorizontalBlocksTrackBoundaries,
} from './highchart-options/seriesHorizontalBlocksOptions';
import buildSeriesRangeOptions, {
  setLinkedRangesHovered,
} from './highchart-options/seriesRangeOptions';
import { getLineStyleOptionsByDataType } from './highchart-options/seriesStylesOptions';
import { useLineChartTooltipOptions } from './highchart-options/tooltipOptions';
import type { AxisType, XAxisFormatter } from './highchart-options/xAxisOptions';
import { useLineChartXAxisOptions } from './highchart-options/xAxisOptions';
import type { YAxisConfig } from './highchart-options/yAxisOptions';
import {
  getPlotLineColor,
  getPlotLineWidth,
  useLineChartYAxisOptions,
} from './highchart-options/yAxisOptions';
import getLineChartZonesOptions, {
  expandLineChartZones,
  getZoneLegendSeriesOptions,
  isLastPointProjected,
} from './highchart-options/zonesOptions';
import showLocalizedTime from './showLocalizedTimeForGranularity';
import useChartTheme from './theme/useChartTheme';
import { ChartStyleMode, ChartType, SeriesDataTypes } from './types/BaseChart';
import type { ChartDependencyStatus, ChartLegendAlign, ChartUpdatePolicy } from './types/BaseChart';
import type { SingleLineSeries, HorizontalBlocks, OnHorizontalBlockClick } from './types/LineChart';
import useCombinedChartRenderCallback from './useCombinedChartRenderCallback';
import useCyclingTimeSeriesLegendItemClickHandler from './useCyclingTimeSeriesLegendItemClickHandler';
import type { SelectionCallback } from './useOnSelectChartRegion';

// Stands in for an absent range formatter so `useStableCallback` can always run, though
// `hasRangeFormatter` keeps it from being used. Its type is what the hook infers its own type
// from, so it has to be a full range formatter.
const formatNoRange: RangePointFormatterFn<unknown, unknown> = () => ({ rangeValue: '' });
const formatNoHorizontalBlock: HorizontalBlockTooltipFormatter = ({ seriesName }) => ({
  key: seriesName,
});
const handleNoHorizontalBlockClick: OnHorizontalBlockClick = () => {};

const ProjectedPointMarkerLineWidth = 2;

// Loading/error renders can rebuild data or formatter props without changing the empty chart.
// Highcharts only receives copies of these options, so these shared arrays are never mutated.
const emptyLineSeries: Array<
  SeriesSplineOptions | SeriesAreasplinerangeOptions | SeriesXrangeOptions
> = [];
const emptyLineSeriesResult = { series: emptyLineSeries };
const emptyLegendSeries: SeriesSplineOptions[] = [];

// A line shows its `displayOnHover` band while it is hovered (see `LineRange.displayOnHover`).
const linkedRangeHoverEvents: Pick<SeriesSplineOptions, 'events'> = {
  events: {
    mouseOver() {
      setLinkedRangesHovered(this, true);
    },
    mouseOut() {
      setLinkedRangesHovered(this, false);
    },
  },
};

type LineChartProps<X extends number, Y extends number, RangeTag = unknown, BlockMeta = unknown> = {
  data: {
    series: Array<SingleLineSeries<X, Y, RangeTag>>;
    horizontalBlocks?: HorizontalBlocks<X, BlockMeta>;
  };

  /**
   * Formatters for content appear in tooltips
   * Tooltip next to the hovered point has format: colored-dot formated-key formated-value
   * Tooltip close to the x-axis has format: formated-x-value
   */
  tooltipFormatters: {
    formatSeriesKeyForPoint: SeriesKeyForPointFormatter<X>;
    formatSeriesValueForPoint: SeriesValueForPointFormatter<Y, X>;
    /** A second line under a series' tooltip row, e.g. a confidence interval for the hovered line. */
    formatSeriesDetailForPoint?: SeriesDetailForPointFormatter<Y, X>;
    formatXForPoint: (x: number | string) => string;
    formatRange?: RangePointFormatterFn<RangeTag, X>;
    formatHorizontalBlock?: HorizontalBlockTooltipFormatter<BlockMeta>;
    /**
     * Text, optionally a link, at the bottom of the tooltip. When given, the tooltip lists
     * every series in one label however many there are, and stays open while the pointer
     * moves onto it.
     */
    formatMetaText?: TooltipMetaTextFormatter<X>;
  };

  xAxisFormatter: XAxisFormatter;
  xAxisType: AxisType;
  xAxisTickPositions?: number[];
  xAxisBounds?: [number, number];

  yAxisConfigs?: YAxisConfig[];

  zoneLegendItemFormatter?: (type: SeriesDataTypes) => string;
  /** Where the legend sits along the bottom of the chart. Centered when omitted. */
  legendAlign?: ChartLegendAlign;

  chartStyleMode?: ChartStyleMode;
  /**
   * If not specified, the chart will be rendered with a chartStyleMode dependent default height
   */
  height?: number;

  onSelectChartRegion?: SelectionCallback<X>;
  onHorizontalBlockClick?: OnHorizontalBlockClick<BlockMeta>;
  onChartLoad?: () => void;
  onChartRender?: () => void;
  onChartDependencyStatus?: (status: ChartDependencyStatus) => void;
  chartUpdatePolicy?: ChartUpdatePolicy;
} & AnnotationProps;

const LineChart = <X extends number, Y extends number, RangeTag = unknown, BlockMeta = unknown>({
  data,
  xAxisFormatter,
  xAxisTickPositions,
  xAxisType,
  xAxisBounds,
  yAxisConfigs,
  onSelectChartRegion,
  onHorizontalBlockClick: givenOnHorizontalBlockClick,
  onChartLoad,
  onChartRender: onChartRenderCallback,
  onChartDependencyStatus,
  onAnnotationsPositionsUpdated,
  annotations,
  height,
  tooltipFormatters,
  zoneLegendItemFormatter,
  legendAlign,
  chartStyleMode = ChartStyleMode.Normal,
  chartUpdatePolicy,
}: LineChartProps<X, Y, RangeTag, BlockMeta>) => {
  const theme = useChartTheme();
  const palette = useChartColors();
  const isChartInAbnormalState = useChartIsInAbnormalState();
  const { updateSeriesLegendItemClickHandlers } = useCyclingTimeSeriesLegendItemClickHandler();
  const perSeriesPointFormatter = usePerSeriesTooltipPointFormatter({
    formatSeriesKeyForPoint: tooltipFormatters.formatSeriesKeyForPoint,
    formatSeriesValueForPoint: tooltipFormatters.formatSeriesValueForPoint,
    formatSeriesDetailForPoint: tooltipFormatters.formatSeriesDetailForPoint,
  });
  const formatXForPoint = useStableCallback(tooltipFormatters.formatXForPoint);
  const hasRangeFormatter = tooltipFormatters.formatRange !== undefined;
  const formatRange = useStableCallback(tooltipFormatters.formatRange ?? formatNoRange);
  const hasHorizontalBlockFormatter = tooltipFormatters.formatHorizontalBlock !== undefined;
  const formatHorizontalBlock = useStableCallback(
    tooltipFormatters.formatHorizontalBlock ?? formatNoHorizontalBlock,
  );
  const hasHorizontalBlockClick = givenOnHorizontalBlockClick !== undefined;
  const onHorizontalBlockClick = useStableCallback(
    givenOnHorizontalBlockClick ?? handleNoHorizontalBlockClick,
  );

  const { series: givenSeries, horizontalBlocks } = data;
  const {
    series,
    minYAxisOverride,
  }: {
    series: Array<SeriesSplineOptions | SeriesAreasplinerangeOptions | SeriesXrangeOptions>;
    minYAxisOverride?: number;
  } = useMemo(() => {
    if (isChartInAbnormalState) {
      return emptyLineSeriesResult;
    }

    let minDataPoint = Infinity;
    const marksLastPoint = givenSeries.map(
      ({ zones, dataPoints }) =>
        !!zones &&
        isLastPointProjected(
          zones,
          dataPoints.map(([x]) => x),
        ),
    );
    // The hollow marker is outlined in its series color, and a `displayOnHover` band is filled in
    // its line's color, so both need the colors known up front.
    const pinsColors =
      marksLastPoint.some(Boolean) ||
      givenSeries.some(({ range }) => range?.displayOnHover === true);
    const assignSeriesColor = createSeriesColorAssigner(palette);
    const zoneTypes = new Set<SeriesDataTypes>();
    const results: Array<SeriesSplineOptions | SeriesAreasplinerangeOptions | SeriesXrangeOptions> =
      [];
    // Bands go after all the lines, so a band appearing or going away doesn't shift the lines'
    // positions, which is how Highcharts matches lines without ids when the chart updates.
    const rangeResults: SeriesAreasplinerangeOptions[] = [];
    const rangeFormatter = hasRangeFormatter ? getRangePointFormatter({ formatRange }) : undefined;

    for (const [
      idx,
      {
        id,
        name,
        dataPoints,
        type,
        zones,
        custom,
        yAxisId,
        color,
        showMarker,
        opacity,
        showInLegend,
        connectNulls,
        range: seriesRange,
      },
    ] of givenSeries.entries()) {
      for (const [, y] of dataPoints) {
        if (y !== null && y < minDataPoint) {
          minDataPoint = y;
        }
      }

      // Expand zones for styling: include line segments connecting to noisy points
      const timestamps = zones ? dataPoints.map((point) => point[0]) : [];
      const expandedZones = zones && expandLineChartZones(zones, timestamps);
      const lineStyleOptions = getLineStyleOptionsByDataType(
        theme,
        type,
        color,
        showMarker,
        opacity,
        connectNulls,
      );
      const { color: seriesColor, colorIndex } = assignSeriesColor(lineStyleOptions.color);
      const lastDataPoint = dataPoints.at(-1);
      const showsRangeOnHover = seriesRange?.displayOnHover === true;
      // A band links to its line by id.
      const lineId = id ?? (seriesRange ? `analytics-ui-line-${idx}` : undefined);

      // 1. Create series options for each provided series
      const result: SeriesSplineOptions = {
        id: lineId,
        name,
        // A projected last point, such as a period that is still open, gets a hollow marker.
        data:
          marksLastPoint[idx] && lastDataPoint
            ? [
                ...dataPoints.slice(0, -1),
                {
                  x: lastDataPoint[0],
                  y: lastDataPoint[1],
                  marker: {
                    enabled: true,
                    fillColor: theme.color.surface0,
                    lineColor: seriesColor,
                    lineWidth: ProjectedPointMarkerLineWidth,
                  },
                },
              ]
            : dataPoints,
        custom: {
          ...custom,
          seriesType: type, // Add series type to custom metadata
          zones, // Keep original zones for tooltip formatter (unexpanded)
        },
        type: ChartType.Spline,
        zIndex: givenSeries.length - idx,
        ...lineStyleOptions,
        ...(pinsColors && { colorIndex }),
        ...(expandedZones ? getLineChartZonesOptions(theme, expandedZones, type) : {}),
        tooltip: {
          pointFormatter: perSeriesPointFormatter,
        },
        yAxis: yAxisId,
        ...(showInLegend === undefined ? {} : { showInLegend }),
        ...(showsRangeOnHover && linkedRangeHoverEvents),
      };
      results.push(result);

      if (seriesRange && lineId !== undefined) {
        for (const [, low] of seriesRange.bottomDataPoints) {
          if (low !== null && low < minDataPoint) {
            minDataPoint = low;
          }
        }
        rangeResults.push(
          buildSeriesRangeOptions({
            range: seriesRange,
            lineId,
            theme,
            rangeFormatter,
            lineColor: typeof seriesColor === 'string' ? seriesColor : undefined,
            yAxisId,
          }),
        );
      }

      // 2. If zones are defined, gather all zone types from the series that will be included in the final results.
      if (zones) {
        for (const { type: zoneType } of zones) {
          zoneTypes.add(zoneType);
        }
      }
      if (zoneTypes.size) {
        zoneTypes.add(type);
      }
    }

    // To display legends for zones, we add a dummy series with no data points for each
    // zone type. Each dummy series uses the empty path symbol defined above and renders
    // legends with their respective zone line style and color. They don't show up in tooltips
    // either because we skip tooltip for points with no data
    let zoneSeriesResults: SeriesSplineOptions[] = [];
    if (zoneTypes.size) {
      const dedupedZoneTypesWithLegends = Array.from(
        new Set(
          Array.from(zoneTypes).map((type) => {
            // line charts don't differentiate between Total and Normal, so we treat them as the same
            // otherwise we will have two duplicate legends for Total and Normal
            if (type === SeriesDataTypes.Total) {
              return SeriesDataTypes.Normal;
            }
            return type;
          }),
        ),
      ).filter((zoneType) => {
        const legendLabel = zoneLegendItemFormatter?.(zoneType) ?? '';
        return legendLabel !== '';
      });

      // Only show legends if there are multiple distinct types with labels (meaningful distinction)
      // If all zones are the same type or only have one type with a label, don't show any legend
      zoneSeriesResults =
        dedupedZoneTypesWithLegends.length > 1
          ? dedupedZoneTypesWithLegends
              .sort((t1, t2) => {
                if (t1 === SeriesDataTypes.Normal) {
                  return -1;
                }
                if (t2 === SeriesDataTypes.Normal) {
                  return 1;
                }
                return 0;
              })
              .map((zoneType, idx) => ({
                id: `zone-${idx}-${zoneType}`,
                ...getZoneLegendSeriesOptions(
                  theme,
                  zoneType,
                  zoneLegendItemFormatter?.(zoneType) ?? '',
                  results.length,
                ),
                custom: { legendOnly: true },
              }))
          : [];
    }

    results.push(...rangeResults);

    if (horizontalBlocks) {
      const horizontalBlocksResults = buildSeriesHorizontalBlocksOptions({
        horizontalBlocks,
        theme,
        blockFormatter: getHorizontalBlockPointFormatter({
          formatX: formatXForPoint,
          formatHorizontalBlock: hasHorizontalBlockFormatter ? formatHorizontalBlock : undefined,
          theme,
        }),
        onBlockClick: hasHorizontalBlockClick ? onHorizontalBlockClick : undefined,
      });
      results.push(
        ...(pinsColors
          ? horizontalBlocksResults.map((block) => ({
              ...block,
              colorIndex: assignSeriesColor(block.color).colorIndex,
            }))
          : horizontalBlocksResults),
      );
    }

    return {
      series: results.concat(zoneSeriesResults),
      minYAxisOverride: minDataPoint !== Infinity && minDataPoint < 0 ? minDataPoint : undefined,
    };
  }, [
    formatHorizontalBlock,
    formatRange,
    formatXForPoint,
    givenSeries,
    hasHorizontalBlockClick,
    hasHorizontalBlockFormatter,
    hasRangeFormatter,
    horizontalBlocks,
    isChartInAbnormalState,
    onHorizontalBlockClick,
    palette,
    perSeriesPointFormatter,
    theme,
    zoneLegendItemFormatter,
  ]);

  // A y-axis plot line with a `legendName` gets a legend entry that can't be clicked.
  const plotLineLegendSeries = useMemo(
    (): SeriesSplineOptions[] =>
      isChartInAbnormalState
        ? emptyLegendSeries
        : (yAxisConfigs ?? [])
            .flatMap(({ plotLines }) => plotLines ?? [])
            .flatMap((plotLine, idx) =>
              plotLine.legendName === undefined
                ? []
                : [
                    {
                      ...getZoneLegendSeriesOptions(
                        theme,
                        SeriesDataTypes.Normal,
                        plotLine.legendName,
                      ),
                      id: `plot-line-${idx}`,
                      color: getPlotLineColor(theme, plotLine),
                      lineWidth: getPlotLineWidth(plotLine),
                      enableMouseTracking: false,
                      custom: { legendOnly: true },
                    },
                  ],
            ),
    [isChartInAbnormalState, theme, yAxisConfigs],
  );

  const { annotationOptions, plotBandsOptions } = useAnnotationsOptions(
    isChartInAbnormalState ? undefined : annotations,
  );

  const plotOptions = useLineChartPlotOptions();

  const xAxisOptions = useLineChartXAxisOptions({
    axisType: xAxisType,
    tickPositions: xAxisTickPositions,
    xAxisFormatter,
    plotBandsOptions,
    xAxisBounds: isChartInAbnormalState ? undefined : xAxisBounds,
  });

  const horizontalBlocksTrackBoundaries = useMemo(
    () => (horizontalBlocks ? getHorizontalBlocksTrackBoundaries(horizontalBlocks) : undefined),
    [horizontalBlocks],
  );
  const yAxisOptions = useLineChartYAxisOptions({
    chartStyleMode,
    yAxisConfigs,
    minYAxisOverride,
    isAnnotationOn: !!annotations?.length,
    hasHorizontalBlocks: series.some(({ type }) => type === 'xrange'),
    horizontalBlocksTrackBoundaries,
  });

  const onAnnotationsChartRender = useAnnotationsCallback({
    annotations,
    onAnnotationsPositionsUpdated,
  });
  const hasTrackBoundaries = !!horizontalBlocksTrackBoundaries?.length;
  const onAnnotationsAndTracksChartRender = useMemo<ChartRenderCallbackFunction | undefined>(
    () =>
      hasTrackBoundaries
        ? function onTracksChartRender(this: Chart, event: Event) {
            onAnnotationsChartRender?.call(this, event);
            centerHorizontalBlocksInTracks(this);
          }
        : onAnnotationsChartRender,
    [hasTrackBoundaries, onAnnotationsChartRender],
  );
  const onChartRender = useCombinedChartRenderCallback(
    onAnnotationsAndTracksChartRender,
    onChartRenderCallback,
  );
  const chartOptions = useLineChartChartOptions({
    onSelectChartRegion,
    onChartLoad,
    onChartRender,
    chartStyleMode,
    height,
  });

  const tooltipOptions = useLineChartTooltipOptions({
    formatX: formatXForPoint,
    formatMetaText: tooltipFormatters.formatMetaText,
  });

  const legendTitleAndCreditOptions = useLegendTitleAndCreditOptions({
    chartStyleMode,
    legendAlign,
  });
  const smallHeightResponsiveRulesOptions = useSmallHeightResponsiveRulesOptions();
  const narrowWidthResponsiveRulesOptions = useNarrowWidthResponsiveRulesOptions();

  const highchartsOptions = useMemo(() => {
    const options: Options = {
      series: [...series, ...plotLineLegendSeries],
      annotations: annotationOptions,
      plotOptions,
      chart: chartOptions,
      xAxis: xAxisOptions,
      yAxis: yAxisOptions,
      tooltip: tooltipOptions,
      responsive: {
        rules: [
          smallHeightResponsiveRulesOptions,
          ...(chartStyleMode === ChartStyleMode.Minimal ? [] : [narrowWidthResponsiveRulesOptions]),
        ],
      },
      ...legendTitleAndCreditOptions,
    };

    updateSeriesLegendItemClickHandlers(options);

    return options;
  }, [
    series,
    plotLineLegendSeries,
    chartStyleMode,
    annotationOptions,
    plotOptions,
    chartOptions,
    xAxisOptions,
    yAxisOptions,
    tooltipOptions,
    smallHeightResponsiveRulesOptions,
    narrowWidthResponsiveRulesOptions,
    legendTitleAndCreditOptions,
    updateSeriesLegendItemClickHandlers,
  ]);

  return (
    <GenericSeriesChart
      options={highchartsOptions}
      onChartDependencyStatus={onChartDependencyStatus}
      showLocalizedTime={xAxisType.type === 'datetime' && showLocalizedTime(xAxisType.granularity)}
      chartUpdatePolicy={chartUpdatePolicy}
    />
  );
};

export default WithAnnotations(React.memo(LineChart));
