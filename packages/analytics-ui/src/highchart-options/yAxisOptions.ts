import { useCallback, useMemo } from 'react';
import type {
  AxisLabelsFormatterCallbackFunction,
  AxisLabelsFormatterContextObject,
  YAxisOptions,
} from 'highcharts';
import { getChartThemedColors } from '../color';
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

export type YAxisConfig = {
  id?: string;
  yAxisFormatter?: YAxisFormatter;
  yAxisTitle?: string;
  visible?: boolean;
  decimalPrecision?: number;
};

export type YAxisFormatter = ({ value }: { value: string | number }) => string;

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
      const { yAxisTitle, yAxisFormatter, visible, id, decimalPrecision } = yAxisConfig;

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
      };
    },
    [defaultYAxisOptions],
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
      plotLines: highlightXAxis
        ? [
            {
              color: getChartThemedColors(theme).axis,
              width: 3,
              value: 0,
            },
          ]
        : undefined,
      visible: yAxisConfig?.visible ?? defaultYAxisOptions.visible,
    }),
    [
      defaultYAxisOptions,
      highlightXAxis,
      theme,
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
