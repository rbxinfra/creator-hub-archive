import React, { useMemo } from 'react';
import type {
  Chart,
  ChartRenderCallbackFunction,
  Options,
  SeriesColumnOptions,
  SeriesSplineOptions,
} from 'highcharts';
import type { AnnotationProps } from './annotations/WithAnnnotations';
import WithAnnotations from './annotations/WithAnnnotations';
import {
  createSeriesColorAssigner,
  getChartColorHexString,
  getChartThemedColors,
  useChartColors,
} from './color';
import { useChartIsInAbnormalState } from './context/ChartIsInAbnormalStateContext';
import type {
  SeriesKeyForPointFormatter,
  SeriesValueForPointFormatter,
  TooltipMetaTextFormatter,
} from './formatters/tooltipFormatters';
import { usePerSeriesTooltipPointFormatter } from './formatters/tooltipFormatters';
import GenericSeriesChart from './GenericSeriesChart';
import {
  useAnnotationsCallback,
  useAnnotationsOptions,
} from './highchart-options/annotationsOptions';
import { useColumnChartChartOptions } from './highchart-options/chartOptions';
import useLegendTitleAndCreditOptions from './highchart-options/legendCreditAndTitleOptions';
import { useColumnChartPlotOptions } from './highchart-options/plotOptions';
import {
  useNarrowWidthResponsiveRulesOptions,
  useSmallHeightResponsiveRulesOptions,
} from './highchart-options/responsiveRulesOptions';
import { useColumnSeriesPointOptions } from './highchart-options/seriesPointOptions';
import { getColumnStyleOptionsByDataType } from './highchart-options/seriesStylesOptions';
import { useColumnChartTooltipOptions } from './highchart-options/tooltipOptions';
import type { AxisType, XAxisFormatter } from './highchart-options/xAxisOptions';
import { useColumnChartXAxisOptions } from './highchart-options/xAxisOptions';
import type { YAxisConfig } from './highchart-options/yAxisOptions';
import { useColumnChartYAxisOptions } from './highchart-options/yAxisOptions';
import getLineChartZonesOptions, {
  expandLineChartZones,
  getColumnChartZonesOptions,
  getProjectedColumnStyle,
} from './highchart-options/zonesOptions';
import showLocalizedTime from './showLocalizedTimeForGranularity';
import useChartTheme from './theme/useChartTheme';
import type { ChartDependencyStatus, ChartLegendAlign } from './types/BaseChart';
import { ChartStyleMode, ChartType, SeriesDataTypes } from './types/BaseChart';
import type {
  CategoricalSingleColumnSeries,
  NonCategoricalSingleColumnSeries,
} from './types/ColumnChart';
import useCombinedChartRenderCallback from './useCombinedChartRenderCallback';
import useCyclingTimeSeriesLegendItemClickHandler from './useCyclingTimeSeriesLegendItemClickHandler';
import type { SelectionCallback } from './useOnSelectChartRegion';

// Zone series only exist to draw legend items, which must not be clickable or hoverable.
const ZoneSeriesClassName = 'pointer-events-none';

/**
 * Highcharts fills a column series' legend square but leaves out its border, so after every
 * render, this gives each zone legend item the border of the columns it stands for. A hidden item
 * gets the legend's hidden color, like the fill Highcharts dims.
 */
const drawZoneLegendBorders = (chart: Chart) => {
  const hiddenColor = chart.legend.options.itemHiddenStyle?.color;
  for (const { options, legendItem, visible } of chart.series) {
    if (
      options.type === 'column' &&
      options.className === ZoneSeriesClassName &&
      options.borderWidth
    ) {
      // `dashstyle` scales its dashes by the current `stroke-width`, so it has to come after it.
      legendItem?.symbol?.attr({
        stroke: visible ? options.borderColor : hiddenColor,
        'stroke-width': options.borderWidth,
        dashstyle: options.dashStyle,
      });
    }
  }
};

type ColumnChartProps<CategoricalX extends string, X extends number, Y extends number> = {
  data:
    | {
        orderedCategories: string[];
        series: Array<CategoricalSingleColumnSeries<CategoricalX, Y>>;
      }
    | {
        series: Array<NonCategoricalSingleColumnSeries<X, Y>>;
      };

  /**
   * Formatters for content appear in tooltips
   * Tooltip next to the hovered point has format: colored-dot formated-key formated-value
   * Tooltip close to the x-axis has format: formated-x-value
   */
  tooltipFormatters: {
    formatSeriesKeyForPoint: SeriesKeyForPointFormatter<CategoricalX | X>;
    formatSeriesValueForPoint: SeriesValueForPointFormatter<Y>;
    formatXForPoint: (x: number | string) => string;
    /**
     * Text, optionally a link, at the bottom of the tooltip. When given, the tooltip lists
     * every series in one label however many there are, and stays open while the pointer
     * moves onto it.
     */
    formatMetaText?: TooltipMetaTextFormatter<CategoricalX | X>;
  };

  xAxisFormatter: XAxisFormatter;
  xAxisType: AxisType;
  xAxisBounds?: [number, number];

  yAxisConfig?: YAxisConfig;

  /**
   * Labels the legend items for columns in a zone. A `Projection` label adds an item for projected
   * columns, and a `Normal` label adds one for the rest, though each series' own item already
   * shows those. Unlike `LineChart`'s, a `Projection` label is enough on its own, while a `Normal`
   * label alone adds nothing.
   */
  zoneLegendItemFormatter?: (type: SeriesDataTypes) => string;

  stacking?: boolean;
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
} & AnnotationProps;

const ColumnChart = <CategoricalX extends string, X extends number, Y extends number>({
  data,
  xAxisFormatter,
  xAxisType,
  xAxisBounds,
  yAxisConfig,
  annotations,
  onAnnotationsPositionsUpdated,
  height,
  onSelectChartRegion,
  onChartLoad,
  onChartRender: onChartRenderCallback,
  onChartDependencyStatus,
  tooltipFormatters,
  zoneLegendItemFormatter,
  stacking = true,
  legendAlign,
  chartStyleMode = ChartStyleMode.Normal,
}: ColumnChartProps<CategoricalX, X, Y>) => {
  const theme = useChartTheme();
  const palette = useChartColors();
  const isChartInAbnormalState = useChartIsInAbnormalState();
  const { updateSeriesLegendItemClickHandlers } = useCyclingTimeSeriesLegendItemClickHandler();
  const seriesPointOptions = useColumnSeriesPointOptions();

  /**
   * Check if there any positive columns (i.e. above x-axis)
   * For example, for column chart below:
   *           highest altitude: 3
   *                  ⬆️
   *                  ||
   *         ||    || ||    ||
   *   || || || || || || || || ||
   * 0 ---------------------------
   *            || ||    ||
   *            ||
   *            ⬇️
   *      lowest altitude: -2
   */
  const { hasPositiveAltitude, hasNegativeAltitude } = useMemo(() => {
    return {
      hasPositiveAltitude: data.series.some(({ dataPoints }) => {
        return dataPoints.some(([, y]) => y !== null && y > 0);
      }),
      hasNegativeAltitude: data.series.some(({ dataPoints }) => {
        return dataPoints.some(([, y]) => y !== null && y < 0);
      }),
    };
  }, [data.series]);

  const perSeriesPointFormatter = usePerSeriesTooltipPointFormatter({
    formatSeriesKeyForPoint: tooltipFormatters.formatSeriesKeyForPoint,
    formatSeriesValueForPoint: tooltipFormatters.formatSeriesValueForPoint,
  });

  const orderedCategories = 'orderedCategories' in data ? data.orderedCategories : undefined;
  const categoricalSeries = 'orderedCategories' in data ? data.series : undefined;
  const nonCategoricalSeries = 'orderedCategories' in data ? undefined : data.series;
  const {
    series,
    categories,
  }: {
    series: Array<SeriesColumnOptions | SeriesSplineOptions>;
    categories?: string[];
  } = useMemo(() => {
    if (isChartInAbnormalState) {
      return { series: [] };
    }
    if (orderedCategories && categoricalSeries) {
      const categoryIndexes = new Map(
        orderedCategories.map((category, index) => [category, index]),
      );
      return {
        series: categoricalSeries.map(({ id, name, dataPoints, custom, color }) => {
          const sortedDataPoints = [...dataPoints].sort(
            (pointA, pointB) =>
              (categoryIndexes.get(pointA[0]) ?? Infinity) -
              (categoryIndexes.get(pointB[0]) ?? Infinity),
          );
          return {
            id,
            name,
            data: sortedDataPoints,
            type: ChartType.Column,
            custom,
            color: color ? getChartColorHexString(color, theme) : undefined,
            point: seriesPointOptions,
            // NOTE(shumingxu, 2024-12-10): softThreshold allows highcharts to have a >0 y-axis max even if all data points are negative
            // This allows us to apply maxPadding for annotations without manually overriding the y-axis max.
            // See: https://api.highcharts.com/highcharts/yAxis.maxPadding and y-axis options for column chart
            // TLDR; set softThreshold to false when there are no positive columns
            softThreshold: hasPositiveAltitude,
          };
        }),
        categories: orderedCategories,
      };
    }

    const hasZones = nonCategoricalSeries?.some(({ zones }) => zones?.length) ?? false;
    const assignSeriesColor = createSeriesColorAssigner(palette);
    const results: Array<SeriesColumnOptions | SeriesSplineOptions> = (
      nonCategoricalSeries ?? []
    ).map(({ id, name, dataPoints, type, custom, color, zones }) => {
      // Non-categorical series might have a 'Total' series, need to render it as a line instead of a column
      const isTotalSeries = type === SeriesDataTypes.Total;
      const styleOptions = getColumnStyleOptionsByDataType(theme, type, color);
      const { color: seriesColor, colorIndex } = assignSeriesColor(styleOptions.color);
      const timestamps = dataPoints.map(([x]) => x);
      let zonesOptions = {};
      if (zones) {
        zonesOptions = isTotalSeries
          ? getLineChartZonesOptions(theme, expandLineChartZones(zones, timestamps), type)
          : getColumnChartZonesOptions(zones, timestamps, seriesColor);
      }
      return {
        id,
        name,
        data: dataPoints,
        type: isTotalSeries ? ChartType.Spline : ChartType.Column,
        custom: {
          ...custom,
          seriesType: type, // Add series type to custom metadata
          zones, // For the tooltip formatter
        },
        // Total series is always on top
        zIndex: isTotalSeries ? 2 : 1,
        point: seriesPointOptions,
        ...styleOptions,
        // Zones style columns in their series color, so it has to be known up front.
        ...(hasZones && { colorIndex }),
        ...zonesOptions,
        softThreshold: hasPositiveAltitude,
        tooltip: {
          pointFormatter: perSeriesPointFormatter,
        },
      };
    });

    // Like `LineChart`'s, zone legend items are series without data in the zone legend color,
    // styled like the columns they stand for.
    const zoneLegendColor = getChartThemedColors(theme).zoneLegendSymbol;
    const zoneLegendItems = [
      { type: SeriesDataTypes.Normal, style: { color: zoneLegendColor } },
      { type: SeriesDataTypes.Projection, style: getProjectedColumnStyle(zoneLegendColor) },
    ]
      .map(({ type, style }) => ({ type, style, name: zoneLegendItemFormatter?.(type) ?? '' }))
      .filter(({ name }) => name !== '');
    const zoneLegendSeries: SeriesColumnOptions[] =
      hasZones && zoneLegendItems.some(({ type }) => type === SeriesDataTypes.Projection)
        ? zoneLegendItems.map(({ type, style, name }) => ({
            id: `zone-${type}`,
            name,
            data: [],
            type: ChartType.Column,
            ...style,
            legendIndex: results.length,
            className: ZoneSeriesClassName,
            // Highcharts gives every visible column series a slot of its own unless it is
            // stacked, even one without data, which would narrow the real columns.
            grouping: false,
          }))
        : [];

    return { series: [...results, ...zoneLegendSeries] };
  }, [
    categoricalSeries,
    hasPositiveAltitude,
    isChartInAbnormalState,
    nonCategoricalSeries,
    orderedCategories,
    palette,
    perSeriesPointFormatter,
    seriesPointOptions,
    theme,
    zoneLegendItemFormatter,
  ]);

  const { annotationOptions, plotBandsOptions } = useAnnotationsOptions(
    isChartInAbnormalState ? undefined : annotations,
  );

  const plotOptions = useColumnChartPlotOptions({ stacking });

  const onAnnotationsChartRender = useAnnotationsCallback({
    annotations,
    onAnnotationsPositionsUpdated,
  });
  const hasZoneLegend = series.some(({ className }) => className === ZoneSeriesClassName);
  const onAnnotationsAndZoneLegendChartRender = useMemo<ChartRenderCallbackFunction | undefined>(
    () =>
      hasZoneLegend
        ? function onZoneLegendChartRender(this: Chart, event: Event) {
            onAnnotationsChartRender?.call(this, event);
            drawZoneLegendBorders(this);
          }
        : onAnnotationsChartRender,
    [hasZoneLegend, onAnnotationsChartRender],
  );
  const onChartRender = useCombinedChartRenderCallback(
    onAnnotationsAndZoneLegendChartRender,
    onChartRenderCallback,
  );
  const chartOptions = useColumnChartChartOptions({
    onSelectChartRegion,
    onChartLoad,
    onChartRender,
    chartStyleMode,
    height,
  });

  const xAxisOptions = useColumnChartXAxisOptions({
    xAxisFormatter,
    axisType: xAxisType,
    categories,
    plotBandsOptions,
    xAxisBounds: isChartInAbnormalState ? undefined : xAxisBounds,
  });

  const yAxisOptions = useColumnChartYAxisOptions({
    chartStyleMode,
    yAxisConfig,
    isAnnotationOn: !!annotations?.length,
    // highlight x-axis if there are positive columns and negative columns
    highlightXAxis: hasNegativeAltitude && hasPositiveAltitude,
  });

  const tooltipOptions = useColumnChartTooltipOptions({
    formatX: tooltipFormatters.formatXForPoint,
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
        rules: [smallHeightResponsiveRulesOptions, narrowWidthResponsiveRulesOptions],
      },
      ...legendTitleAndCreditOptions,
    };

    updateSeriesLegendItemClickHandlers(options);

    return options;
  }, [
    series,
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
    />
  );
};

export default WithAnnotations(React.memo(ColumnChart));
