import type {
  FormatterCallbackFunction,
  Point,
  PointOptionsObject,
  Series,
  SeriesAreasplinerangeOptions,
} from 'highcharts';
import { getChartThemedColors } from '../color';
import type { ChartTheme } from '../theme/chartTheme';
import type { LineRange, LinkedLineRange } from '../types/LineChart';

const buildSeriesRangeOptions = <X extends number, Y extends number, Tag>({
  range,
  theme,
  rangeFormatter,
}: {
  range: LineRange<X, Y, Tag>;
  theme: ChartTheme;
  rangeFormatter?: FormatterCallbackFunction<Point>;
}): SeriesAreasplinerangeOptions => {
  const { topDataPoints, bottomDataPoints, tags, id, name, linkToPreviousSeries = true } = range;
  const data: PointOptionsObject[] = [];
  bottomDataPoints.forEach(([ts, bottomVal], idx) => {
    if (idx >= topDataPoints.length) {
      return;
    }
    const topVal = topDataPoints[idx]?.[1];
    const tagVal = tags?.[idx]?.[1];
    // NOTE(gperkins@ 20230303): reverse low & high to draw tooltip on upper line
    data.push({
      x: ts,
      low: topVal ?? undefined,
      high: bottomVal ?? undefined,
      custom: {
        tag: tagVal,
      },
    });
  });
  const rangeResult: SeriesAreasplinerangeOptions = {
    id,
    data,
    name,
    type: 'areasplinerange',
    lineWidth: 0,
    color: getChartThemedColors(theme).benchmarkLineColor,
    marker: { enabled: false, symbol: 'circle' },
    fillOpacity: 0.08,
    ...(linkToPreviousSeries ? { linkedTo: ':previous' } : {}), // ensure they highlight together
    showInLegend: true,
    zIndex: 0,
    tooltip: {
      pointFormatter: rangeFormatter,
    },
  };

  return rangeResult;
};

export default buildSeriesRangeOptions;

// A linked band is transparent until its line is hovered, and never dims other series.
const LinkedRangeFillOpacity = 0.16;
const linkedRangeCustomKey = 'isLinkedRange';

export const buildLinkedRangeOptions = <X extends number, Y extends number>({
  range,
  rangeIndex,
  color,
  yAxisId,
}: {
  range: LinkedLineRange<X, Y>;
  /** The band's position in `data.ranges`, which keeps ids unique when a line has several bands. */
  rangeIndex: number;
  color: string | undefined;
  /** The y-axis of the band's line. Undefined draws on the first axis, as it does for lines. */
  yAxisId: string | undefined;
}): SeriesAreasplinerangeOptions => {
  const { linkedSeriesId, topDataPoints, bottomDataPoints } = range;
  const topByX = new Map(topDataPoints.map(([x, y]) => [x, y]));
  const data: PointOptionsObject[] = [];
  for (const [x, low] of bottomDataPoints) {
    const high = topByX.get(x);
    if (low !== null && high !== undefined && high !== null) {
      data.push({ x, low, high });
    }
  }
  return {
    id: `${linkedSeriesId}-range-${rangeIndex}`,
    type: 'areasplinerange',
    // The band toggles with its line in the legend, and has no legend entry of its own.
    linkedTo: linkedSeriesId,
    yAxis: yAxisId,
    data,
    color,
    fillOpacity: LinkedRangeFillOpacity,
    lineWidth: 0,
    marker: { enabled: false },
    // Hidden by opacity, not visibility, so it stays in the y-axis range and the legend toggle.
    opacity: 0,
    // Hovering its line sets the band to hover (see `setLinkedRangesHovered`). Hovering another
    // line sets it inactive, which keeps it hidden.
    // `lineWidthPlus: 0` keeps hover from outlining the band, which has no line of its own.
    states: { hover: { opacity: 1, lineWidthPlus: 0 }, inactive: { opacity: 0 } },
    enableMouseTracking: false,
    zIndex: 0,
    custom: { [linkedRangeCustomKey]: true },
  };
};

const isLinkedRange = (series: Series) =>
  (series.options.custom as Record<string, unknown> | undefined)?.[linkedRangeCustomKey] === true;

/** Shows or hides the bands linked to a line. Call from the line's mouseOver and mouseOut. */
export const setLinkedRangesHovered = (series: Series, hovered: boolean) => {
  for (const linked of series.linkedSeries) {
    if (isLinkedRange(linked)) {
      linked.setState(hovered ? 'hover' : '');
    }
  }
};
