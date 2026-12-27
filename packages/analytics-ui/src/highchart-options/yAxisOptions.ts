import { useCallback, useMemo } from 'react';
import type {
  Axis,
  AxisLabelsFormatterCallbackFunction,
  AxisLabelsFormatterContextObject,
  AxisTickPositionsArray,
  YAxisOptions,
} from 'highcharts';
import Highcharts from 'highcharts';
import { getChartThemedColors } from '../color';
import type { ChartTheme } from '../theme/chartTheme';
import useChartTheme from '../theme/useChartTheme';
import { ChartStyleMode } from '../types/BaseChart';

export const horizontalBlocksYAxisId = 'horizontal-blocks-lane';

// Blocks live on their own hidden axis spanning 0-1 so a block's `y` reads as a
// fraction of the plot height, independent of whatever the line series measure.
const horizontalBlocksYAxisOptions: YAxisOptions = {
  id: horizontalBlocksYAxisId,
  min: 0,
  max: 1,
  // Keep the 0-1 range exact; ticks would otherwise round the extremes out.
  startOnTick: false,
  endOnTick: false,
  visible: false,
};

export type YAxisPlotLine = { value: number; color?: string; width?: number; legendName?: string };

export const getPlotLineColor = (theme: ChartTheme, { color }: YAxisPlotLine) =>
  color ?? getChartThemedColors(theme).axis;

export const getPlotLineWidth = ({ width }: YAxisPlotLine) => width ?? 1;

export type YAxisConfig = {
  id?: string;
  yAxisFormatter?: YAxisFormatter;
  yAxisTitle?: string;
  visible?: boolean;
  decimalPrecision?: number;
  /**
   * Keeps 0 in the middle of the axis and draws the zero line, even when all values are on one
   * side of it. The axis still sizes to the data: it spans the largest absolute value in both
   * directions. The axis is not tick-aligned with other y-axes, which would add ticks to one end.
   */
  centerZero?: boolean;
  /**
   * Horizontal reference lines, such as a 0% line. They are drawn in the axis color unless a color
   * is given. A line with a `legendName` also gets a legend entry in its color and width, listed
   * after the lines, which can't be clicked. For example, a "Control" entry for the 0% line of a
   * lift chart.
   */
  plotLines?: YAxisPlotLine[];
  /**
   * The axis reaches at least down to `softMin` and up to `softMax`, and further when the data
   * does. For example, a lift axis that always shows a few percent on both sides of 0.
   */
  softMin?: number;
  softMax?: number;
  /**
   * Places ticks on a power of two times a power of 1024, so labels in 1024-based units read
   * round. For example, a byte axis gets `256 MB`, `512 MB`, `768 MB`, `1 GB` rather than
   * `190.73 MB`, `381.47 MB`. `centerZero` takes precedence when both are set.
   */
  binaryUnitTicks?: boolean;
};

export type YAxisFormatter = ({ value }: { value: string | number }) => string;

// A centered axis keeps about as many ticks as Highcharts picked, though never fewer than this.
const MinCenteredTickCount = 7;
// Round intervals as multiples of a power of ten. 2.5 is left out so whole-number intervals stay
// whole.
const NiceIntervalMultiples = [1, 2, 5, 10];

const getNiceIntervalAtLeast = (value: number): number => {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return (NiceIntervalMultiples.find((multiple) => multiple * magnitude >= value) ?? 1) * magnitude;
};

/**
 * Spans Highcharts' default ticks across 0, so the axis reaches its largest value both ways with
 * about as many ticks.
 */
export const mirrorTicksAcrossZero = (ticks: number[]): number[] => {
  // Fewer than two ticks means all values are equal, leaving no interval to mirror.
  if (ticks.length < 2) {
    return ticks;
  }
  const maxAbsTick = Math.max(...ticks.map(Math.abs));
  const targetTicksPerSide = Math.ceil((Math.max(ticks.length, MinCenteredTickCount) - 1) / 2);
  // Never finer than Highcharts' own interval, which already respects `allowDecimals`.
  const interval = Math.max(
    ticks[1] - ticks[0],
    getNiceIntervalAtLeast(maxAbsTick / targetTicksPerSide),
  );
  const ticksPerSide = Math.ceil(Highcharts.correctFloat(maxAbsTick / interval));
  return Array.from({ length: 2 * ticksPerSide + 1 }, (_, i) =>
    Highcharts.correctFloat((i - ticksPerSide) * interval),
  );
};

const BinaryUnitSize = 1024;

const getBinaryUnitAtMost = (value: number): number =>
  BinaryUnitSize ** Math.floor(Math.log(value) / Math.log(BinaryUnitSize));

// Whole units only, so a byte axis never ticks at a fraction of a byte.
const getBinaryIntervalAtLeast = (value: number, largestAbsTick: number): number => {
  if (!(value > 1)) {
    return 1;
  }
  const unit = getBinaryUnitAtMost(value);
  const interval = unit * 2 ** Math.ceil(Math.log2(value / unit));
  // Labels are printed in the largest tick's unit with up to 2 decimals. A step finer than a
  // quarter of that unit would print rounded, such as `1.38 GB` for 1.375 GB.
  const labelUnit = getBinaryUnitAtMost(Math.max(largestAbsTick, 1));
  return labelUnit > interval ? Math.max(interval, labelUnit / 4) : interval;
};

/**
 * Re-spaces Highcharts' default ticks onto 1024-based intervals, keeping about as many ticks and
 * still covering the range they did.
 */
export const alignTicksToBinaryUnits = (ticks: number[]): number[] => {
  // Fewer than two ticks means all values are equal, leaving no interval to re-space.
  if (ticks.length < 2) {
    return ticks;
  }
  const first = ticks[0];
  const last = ticks[ticks.length - 1];
  const interval = getBinaryIntervalAtLeast(
    (last - first) / (ticks.length - 1),
    Math.max(Math.abs(first), Math.abs(last)),
  );
  const startIndex = Math.floor(first / interval);
  const endIndex = Math.ceil(last / interval);
  return Array.from({ length: endIndex - startIndex + 1 }, (_, i) => (startIndex + i) * interval);
};

function binaryUnitTickPositioner(this: Axis): AxisTickPositionsArray {
  return alignTicksToBinaryUnits(this.tickPositions ?? []);
}

function centerZeroTickPositioner(this: Axis): AxisTickPositionsArray {
  return mirrorTicksAcrossZero(this.tickPositions ?? []);
}

const ZeroPlotLineWidth = 0.5;

const getZeroPlotLines = (theme: ChartTheme): YAxisOptions['plotLines'] => [
  { color: getChartThemedColors(theme).axis, width: ZeroPlotLineWidth, value: 0 },
];

const getCenterZeroOptions = (theme: ChartTheme): YAxisOptions => ({
  tickPositioner: centerZeroTickPositioner,
  alignTicks: false,
  plotLines: getZeroPlotLines(theme),
});

const useDefaultYAxisOptions = ({
  chartStyleMode,
  isAnnotationOn,
  minYAxisOverride,
}: {
  chartStyleMode: ChartStyleMode;
  isAnnotationOn?: boolean;
  minYAxisOverride?: number;
}): Pick<
  YAxisOptions,
  'title' | 'labels' | 'gridLineColor' | 'gridLineDashStyle' | 'gridLineWidth' | 'visible'
> => {
  const theme = useChartTheme();
  return useMemo(() => {
    let visible: boolean | undefined;
    switch (chartStyleMode) {
      case ChartStyleMode.Normal:
        visible = true;
        break;
      case ChartStyleMode.Minimal:
        visible = false;
        break;
      default: {
        const exhaustiveCheck: never = chartStyleMode;
        throw new Error(`Unhandled chartStyleMode: ${String(exhaustiveCheck)}`);
      }
    }

    return {
      /*
      NOTE:
      - Removing the line entirely results in a placeholder value and does not remove title
      - Following their documentation https://api.highcharts.com/highcharts/xAxis.title.enabled
        to remove the title by setting text to be undefined
    */
      title: {
        text: undefined,
        style: { color: getChartThemedColors(theme).axisValueText },
      },
      labels: {
        style: {
          color: getChartThemedColors(theme).axisValueText,
        },
      },
      gridLineColor: getChartThemedColors(theme).gridLine,
      gridLineDashStyle: 'ShortDash',
      gridLineWidth: 1,
      min: minYAxisOverride,
      // extend y-axis max padding to make room for rendering annotations
      maxPadding: isAnnotationOn ? 0.15 : undefined,
      visible,
    };
  }, [chartStyleMode, isAnnotationOn, minYAxisOverride, theme]);
};

export const useLineChartYAxisOptions = ({
  chartStyleMode,
  yAxisConfigs,
  isAnnotationOn,
  minYAxisOverride,
  hasHorizontalBlocks,
  horizontalBlocksTrackBoundaries,
}: {
  chartStyleMode: ChartStyleMode;
  yAxisConfigs?: YAxisConfig[];
  isAnnotationOn?: boolean;
  minYAxisOverride?: number;
  hasHorizontalBlocks?: boolean;
  /** Lane axis positions to rule a grid line at, so each track reads as its own row. */
  horizontalBlocksTrackBoundaries?: number[];
}): YAxisOptions[] => {
  const theme = useChartTheme();
  const defaultYAxisOptions = useDefaultYAxisOptions({
    chartStyleMode,
    isAnnotationOn,
    minYAxisOverride,
  });

  const getYAxisOptionsByConfig = useCallback(
    (yAxisConfig: YAxisConfig): YAxisOptions => {
      const {
        yAxisTitle,
        yAxisFormatter,
        visible,
        id,
        decimalPrecision,
        centerZero,
        plotLines,
        softMin,
        softMax,
        binaryUnitTicks,
      } = yAxisConfig;

      function wrappedYAxisFormatter(this: AxisLabelsFormatterContextObject): string {
        const { value } = this;
        return yAxisFormatter ? yAxisFormatter({ value }) : String(value);
      }

      function wrappedDefaultFormatterWithDecimalPrecision(
        this: AxisLabelsFormatterContextObject,
      ): string {
        const defaultLabel = this.axis.defaultLabelFormatter.call(this);
        const numValue = typeof this.value === 'number' ? this.value : parseFloat(this.value);
        const rounded = parseFloat(numValue.toFixed(decimalPrecision));
        if (rounded === numValue) {
          return defaultLabel;
        }
        return defaultLabel.replace(/\d+\.\d+/, (match) =>
          String(parseFloat(parseFloat(match).toFixed(decimalPrecision))),
        );
      }

      return {
        ...defaultYAxisOptions,
        id,
        title: { ...defaultYAxisOptions.title, text: yAxisTitle },
        labels: {
          ...defaultYAxisOptions.labels,
          formatter: yAxisFormatter
            ? wrappedYAxisFormatter
            : wrappedDefaultFormatterWithDecimalPrecision,
        },
        // override default visibility if provided
        visible: visible ?? defaultYAxisOptions.visible,
        allowDecimals: decimalPrecision !== undefined && decimalPrecision === 0 ? false : undefined,
        softMin,
        softMax,
        // Highcharts ignores softMin while a hard min is set, and the default options set one
        // whenever the data dips below 0. Fold softMin into that min so the axis still reaches it.
        ...(softMin !== undefined &&
          minYAxisOverride !== undefined && { min: Math.min(minYAxisOverride, softMin) }),
        // Set even when off: `Chart.update` merges axis options, so a left-out key would keep an
        // earlier byte axis's positioner after the chart switches metrics. Like `centerZero`, the
        // positioner sets its own tick count, so it opts out of aligning ticks with other axes.
        // `alignTicks` is `true` rather than `undefined` when off, because Highcharts copies an
        // `undefined` over its own `true` default and the axis would stop aligning.
        tickPositioner: binaryUnitTicks ? binaryUnitTickPositioner : undefined,
        alignTicks: !binaryUnitTicks,
        ...(centerZero && getCenterZeroOptions(theme)),
        ...(plotLines && {
          plotLines: [
            ...(centerZero ? (getZeroPlotLines(theme) ?? []) : []),
            ...plotLines.map((plotLine) => ({
              value: plotLine.value,
              color: getPlotLineColor(theme, plotLine),
              width: getPlotLineWidth(plotLine),
            })),
          ],
        }),
      };
    },
    [defaultYAxisOptions, minYAxisOverride, theme],
  );

  return useMemo(() => {
    const options =
      !yAxisConfigs || yAxisConfigs.length === 0
        ? [defaultYAxisOptions]
        : yAxisConfigs.map(getYAxisOptionsByConfig);

    if (!hasHorizontalBlocks) {
      return options;
    }

    // Horizontal blocks are positioned as a fraction of the plot height rather
    // than in the units of the series, so they get their own hidden axis. It is
    // appended so the configured axes keep the indexes consumers reference.
    // To rule lines around tracks it has to be visible, so it opts out of
    // drawing anything else an axis would.
    const laneAxisOptions: YAxisOptions = horizontalBlocksTrackBoundaries?.length
      ? {
          ...horizontalBlocksYAxisOptions,
          visible: true,
          tickPositions: horizontalBlocksTrackBoundaries,
          gridLineColor: getChartThemedColors(theme).gridLine,
          gridLineDashStyle: 'ShortDash',
          gridLineWidth: 1,
          lineWidth: 0,
          labels: { enabled: false },
          title: { text: undefined },
        }
      : horizontalBlocksYAxisOptions;
    return [...options, laneAxisOptions];
  }, [
    defaultYAxisOptions,
    getYAxisOptionsByConfig,
    hasHorizontalBlocks,
    horizontalBlocksTrackBoundaries,
    theme,
    yAxisConfigs,
  ]);
};

export const useAreaChartYAxisOptions = ({
  chartStyleMode,
  yAxisConfig,
  minYAxisOverride,
  isAnnotationOn,
}: {
  chartStyleMode: ChartStyleMode;
  yAxisConfig?: YAxisConfig;
  minYAxisOverride?: number;
  isAnnotationOn?: boolean;
}) =>
  useLineChartYAxisOptions({
    chartStyleMode,
    yAxisConfigs: yAxisConfig ? [yAxisConfig] : undefined,
    isAnnotationOn,
    minYAxisOverride,
  })[0];

export const useColumnChartYAxisOptions = ({
  chartStyleMode,
  yAxisConfig,
  isAnnotationOn,
  highlightXAxis,
}: {
  chartStyleMode: ChartStyleMode;
  yAxisConfig?: YAxisConfig;
  isAnnotationOn?: boolean;
  highlightXAxis?: boolean;
}): YAxisOptions => {
  const theme = useChartTheme();
  const yAxisFormatter: AxisLabelsFormatterCallbackFunction = useCallback(
    function formatter(this: AxisLabelsFormatterContextObject) {
      return yAxisConfig?.yAxisFormatter?.({ value: this.value }) ?? '';
    },
    [yAxisConfig],
  );

  const defaultYAxisOptions = useDefaultYAxisOptions({
    chartStyleMode,
    isAnnotationOn,
  });

  return useMemo(
    () => ({
      ...defaultYAxisOptions,
      id: yAxisConfig?.id,
      title: {
        ...defaultYAxisOptions.title,
        text: yAxisConfig?.yAxisTitle,
      },
      labels: {
        ...defaultYAxisOptions.labels,
        formatter: yAxisConfig?.yAxisFormatter ? yAxisFormatter : undefined,
      },
      gridLineWidth: 0.5,
      plotLines: highlightXAxis ? getZeroPlotLines(theme) : undefined,
      visible: yAxisConfig?.visible ?? defaultYAxisOptions.visible,
      // Set even when off, so `Chart.update` clears a positioner from an earlier byte axis.
      // `alignTicks` is `true` when off, since an `undefined` would overwrite Highcharts' default.
      tickPositioner: yAxisConfig?.binaryUnitTicks ? binaryUnitTickPositioner : undefined,
      alignTicks: !yAxisConfig?.binaryUnitTicks,
      ...(yAxisConfig?.centerZero && getCenterZeroOptions(theme)),
    }),
    [
      defaultYAxisOptions,
      highlightXAxis,
      theme,
      yAxisConfig?.binaryUnitTicks,
      yAxisConfig?.centerZero,
      yAxisConfig?.id,
      yAxisConfig?.visible,
      yAxisConfig?.yAxisFormatter,
      yAxisConfig?.yAxisTitle,
      yAxisFormatter,
    ],
  );
};

export const useBarChartYAxisOptions = (): YAxisOptions => {
  return useMemo(
    () => ({
      visible: false,
    }),
    [],
  );
};
