import type {
  FormatterCallbackFunction,
  Point,
  PointOptionsObject,
  Series,
  SeriesAreasplinerangeOptions,
} from 'highcharts';
import { getChartThemedColors } from '../color';
import type { ChartTheme } from '../theme/chartTheme';
import type { LineRange } from '../types/LineChart';

// A `displayOnHover` band is transparent until its line is hovered, and never dims other series.
const HoverRangeFillOpacity = 0.16;
const hoverRangeCustomKey = 'isHoverRange';

/**
 * A line's band, linked to the line by its id. A position-based link (`':previous'`) would break
 * when the band first appears after the chart is drawn: Highcharts appends a series it can't match
 * by id, and matches one without an id to whichever series is at its position.
 */
const buildSeriesRangeOptions = <X extends number, Y extends number, Tag>({
  range,
  lineId,
  theme,
  rangeFormatter,
  lineColor,
  yAxisId,
}: {
  range: LineRange<X, Y, Tag>;
  lineId: string;
  theme: ChartTheme;
  rangeFormatter?: FormatterCallbackFunction<Point>;
  /** The fill of a `displayOnHover` band. */
  lineColor?: string;
  /** The y-axis of the band's line. Undefined draws on the first axis, as it does for lines. */
  yAxisId?: string;
}): SeriesAreasplinerangeOptions => {
  const { topDataPoints, bottomDataPoints, tags, id, name, displayOnHover = false } = range;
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
  const sharedOptions: SeriesAreasplinerangeOptions = {
    id: id ?? `${lineId}-range`,
    data,
    name,
    type: 'areasplinerange',
    lineWidth: 0,
    // The band hides with its line, and hovering the line doesn't dim it.
    linkedTo: lineId,
    ...(yAxisId !== undefined && { yAxis: yAxisId }),
    zIndex: 0,
  };

  if (displayOnHover) {
    return {
      ...sharedOptions,
      color: lineColor,
      fillOpacity: HoverRangeFillOpacity,
      marker: { enabled: false },
      // Hidden by opacity, not visibility, so it stays in the y-axis range and the legend toggle.
      opacity: 0,
      // Hovering its line sets the band to hover (see `setLinkedRangesHovered`). Hovering another
      // line sets it inactive, which keeps it hidden.
      // `lineWidthPlus: 0` keeps hover from outlining the band, which has no line of its own.
      states: { hover: { opacity: 1, lineWidthPlus: 0 }, inactive: { opacity: 0 } },
      enableMouseTracking: false,
      custom: { [hoverRangeCustomKey]: true },
    };
  }

  return {
    ...sharedOptions,
    color: getChartThemedColors(theme).benchmarkLineColor,
    marker: { enabled: false, symbol: 'circle' },
    fillOpacity: 0.08,
    showInLegend: true,
    tooltip: {
      pointFormatter: rangeFormatter,
    },
  };
};

export default buildSeriesRangeOptions;

const isHoverRange = (series: Series) =>
  (series.options.custom as Record<string, unknown> | undefined)?.[hoverRangeCustomKey] === true;

/** Shows or hides a line's `displayOnHover` band. Call from the line's mouseOver and mouseOut. */
export const setLinkedRangesHovered = (series: Series, hovered: boolean) => {
  for (const linked of series.linkedSeries) {
    if (isHoverRange(linked)) {
      linked.setState(hovered ? 'hover' : '');
    }
  }
};
