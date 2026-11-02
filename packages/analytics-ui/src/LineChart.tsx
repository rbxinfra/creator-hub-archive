import React, { useMemo } from 'react';
import type {
  Chart,
  ChartRenderCallbackFunction,
  Options,
  SeriesAreasplinerangeOptions,
  SeriesSplineOptions,
  SeriesXrangeOptions,
} from 'highcharts';
import Highcharts from 'highcharts';
import type { AnnotationProps } from './annotations/WithAnnnotations';
import WithAnnotations from './annotations/WithAnnnotations';
import { createSeriesColorAssigner, getChartThemedColors, useChartColors } from './color';
import { useChartIsInAbnormalState } from './context/ChartIsInAbnormalStateContext';
import type {
  RangePointFormatterFn,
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
import buildSeriesRangeOptions from './highchart-options/seriesRangeOptions';
import { getLineStyleOptionsByDataType } from './highchart-options/seriesStylesOptions';
import { useLineChartTooltipOptions } from './highchart-options/tooltipOptions';
import type { AxisType, XAxisFormatter } from './highchart-options/xAxisOptions';
import { useLineChartXAxisOptions } from './highchart-options/xAxisOptions';
import type { YAxisConfig } from './highchart-options/yAxisOptions';
import { useLineChartYAxisOptions } from './highchart-options/yAxisOptions';
import getLineChartZonesOptions, {
  expandLineChartZones,
  isLastPointProjected,
} from './highchart-options/zonesOptions';
import showLocalizedTime from './showLocalizedTimeForGranularity';
import useChartTheme from './theme/useChartTheme';
import { ChartStyleMode, ChartType, SeriesDataTypes } from './types/BaseChart';
import type { ChartDependencyStatus, ChartLegendAlign, ChartUpdatePolicy } from './types/BaseChart';
import type { SingleLineSeries, LineRange, HorizontalBlocks } from './types/LineChart';
import useCombinedChartRenderCallback from './useCombinedChartRenderCallback';
import useCyclingTimeSeriesLegendItemClickHandler from './useCyclingTimeSeriesLegendItemClickHandler';
import type { SelectionCallback } from './useOnSelectChartRegion';
import useStableCallback from './utils/useStableCallback';

const zoneSymbol = 'zone-symbol';

// Empty path symbol named 'zone' used for zone series. Hoisted to module
// scope so it isn't recreated on every `LineChart` render and to satisfy
// `unicorn/consistent-function-scoping`.
const zonePath = (): [] => [];

// Stands in for an absent range formatter so `useStableCallback` can always run, though
// `hasRangeFormatter` keeps it from being used. Its type is what the hook infers its own type
// from, so it has to be a full range formatter.
const formatNoRange: RangePointFormatterFn<unknown, unknown> = () => ({ rangeValue: '' });

// Zone series only exist to draw legend items, which must not be clickable or hoverable.
const ZoneSeriesClassName = 'pointer-events-none';

const ProjectedPointMarkerLineWidth = 2;

type LineChartProps<X extends number, Y extends number, RangeTag> = {
  data: {
    series: Array<SingleLineSeries<X, Y>>;
    range?: LineRange<X, Y, RangeTag>;
    horizontalBlocks?: HorizontalBlocks<X>;
  };

  /**
   * Formatters for content appear in tooltips
   * Tooltip next to the hovered point has format: colored-dot formated-key formated-value
   * Tooltip close to the x-axis has format: formated-x-value
   */
  tooltipFormatters: {
    formatSeriesKeyForPoint: SeriesKeyForPointFormatter<X>;
    formatSeriesValueForPoint: SeriesValueForPointFormatter<Y>;
    formatXForPoint: (x: number | string) => string;
    formatRange?: RangePointFormatterFn<RangeTag, X>;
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
  onChartLoad?: () => void;
  onChartRender?: () => void;
  onChartDependencyStatus?: (status: ChartDependencyStatus) => void;
  chartUpdatePolicy?: ChartUpdatePolicy;
} & AnnotationProps;

const LineChart = <X extends number, Y extends number, RangeTag>({
  data,
  xAxisFormatter,
  xAxisTickPositions,
  xAxisType,
  xAxisBounds,
  yAxisConfigs,
  onSelectChartRegion,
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
}: LineChartProps<X, Y, RangeTag>) => {
  const theme = useChartTheme();
  const palette = useChartColors();
  const isChartInAbnormalState = useChartIsInAbnormalState();
  const { updateSeriesLegendItemClickHandlers } = useCyclingTimeSeriesLegendItemClickHandler();

  // Register the empty 'zone' path symbol on first render.
  Highcharts.SVGRenderer.prototype.symbols[zoneSymbol] ??= zonePath;

  const perSeriesPointFormatter = usePerSeriesTooltipPointFormatter({
    formatSeriesKeyForPoint: tooltipFormatters.formatSeriesKeyForPoint,
    formatSeriesValueForPoint: tooltipFormatters.formatSeriesValueForPoint,
  });
  const formatXForPoint = useStableCallback(tooltipFormatters.formatXForPoint);
  const hasRangeFormatter = tooltipFormatters.formatRange !== undefined;
  const formatRange = useStableCallback(tooltipFormatters.formatRange ?? formatNoRange);

  const { series: givenSeries, range, horizontalBlocks } = data;
  const {
    series,
    minYAxisOverride,
  }: {
    series: Array<SeriesSplineOptions | SeriesAreasplinerangeOptions | SeriesXrangeOptions>;
    minYAxisOverride?: number;
  } = useMemo(() => {
    if (isChartInAbnormalState) {
      return { series: [] };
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
    // The hollow marker is outlined in its series color, so it has to be known up front.
    const pinsColors = marksLastPoint.some(Boolean);
    const assignSeriesColor = createSeriesColorAssigner(palette);
    const zoneTypes = new Set<SeriesDataTypes>();
    const results: Array<SeriesSplineOptions | SeriesAreasplinerangeOptions | SeriesXrangeOptions> =
      [];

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
      );
      const { color: seriesColor, colorIndex } = assignSeriesColor(lineStyleOptions.color);
      const lastDataPoint = dataPoints.at(-1);

      // 1. Create series options for each provided series
      const result: SeriesSplineOptions = {
        id,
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
      };
      results.push(result);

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
                name: zoneLegendItemFormatter?.(zoneType) ?? '',
                data: [],
                type: ChartType.Spline,
                marker: {
                  symbol: zoneSymbol,
                },
                dashStyle: getLineStyleOptionsByDataType(theme, zoneType).dashStyle,
                color: getChartThemedColors(theme).zoneLegendSymbol,
                legendIndex: results.length,
                className: ZoneSeriesClassName,
              }))
          : [];
    }

    if (range) {
      // include range series
      const rangeResult = buildSeriesRangeOptions({
        range,
        theme,
        rangeFormatter: hasRangeFormatter ? getRangePointFormatter({ formatRange }) : undefined,
      });
      results.push(rangeResult);
    }

    if (horizontalBlocks) {
      const horizontalBlocksResults = buildSeriesHorizontalBlocksOptions({
        horizontalBlocks,
        theme,
        blockFormatter: getHorizontalBlockPointFormatter({
          formatX: formatXForPoint,
          theme,
        }),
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
    formatRange,
    formatXForPoint,
    givenSeries,
    hasRangeFormatter,
    horizontalBlocks,
    isChartInAbnormalState,
    palette,
    perSeriesPointFormatter,
    range,
    theme,
    zoneLegendItemFormatter,
  ]);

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
      series,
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
