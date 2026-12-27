import type {
  ColorType,
  SeriesColumnOptions,
  SeriesSplineOptions,
  SeriesZonesOptionsObject,
} from 'highcharts';
import Highcharts from 'highcharts';
import { getChartThemedColors } from '../color';
import type { ChartTheme } from '../theme/chartTheme';
import { ChartType, SeriesDataTypes } from '../types/BaseChart';
import type { ChartLastZoneAnnotation, ChartZoneAnnotation, ChartZones } from '../types/ChartZones';
import type { ColumnChartZones } from '../types/ColumnChart';
import { getLineStyleOptionsByDataType } from './seriesStylesOptions';

const ProjectedColumnFillOpacity = 0.3;
const ProjectedColumnBorderWidth = 1;

const ZoneLegendSymbol = 'zone-symbol';
// Hoisted to module scope so it isn't recreated on every render and to satisfy
// `unicorn/consistent-function-scoping`.
const emptyPath = (): [] => [];

/** Zone series only exist to draw legend items, which must not be clickable or hoverable. */
const ZoneSeriesClassName = 'pointer-events-none';

/**
 * A series without data that adds a legend item for a zone `type`: a line without a marker in the
 * zone legend gray, dashed like lines of that type.
 */
export const getZoneLegendSeriesOptions = (
  theme: ChartTheme,
  type: SeriesDataTypes,
  name: string,
  legendIndex?: number,
): SeriesSplineOptions => {
  Highcharts.SVGRenderer.prototype.symbols[ZoneLegendSymbol] ??= emptyPath;
  return {
    name,
    data: [],
    type: ChartType.Spline,
    marker: { symbol: ZoneLegendSymbol },
    dashStyle: getLineStyleOptionsByDataType(theme, type).dashStyle,
    color: getChartThemedColors(theme).zoneLegendSymbol,
    ...(legendIndex !== undefined && { legendIndex }),
    className: ZoneSeriesClassName,
  };
};

// Highcharts' column series reads these from zones, though its zone type leaves them out.
type ColumnZoneOptions = SeriesZonesOptionsObject & {
  borderColor?: ColorType;
  borderWidth?: number;
};

/**
 * Widens each zone to its neighboring points so the line segments leading into and out of the
 * zone take its style.
 */
export const expandLineChartZones = (zones: ChartZones, timestamps: number[]) =>
  zones.map((zone) => {
    const startIdx = timestamps.findIndex((t) => t === zone.start);
    const endIdx =
      zone.end === null ? timestamps.length - 1 : timestamps.findIndex((t) => t === zone.end);

    // Safety check: if zone timestamps not found in dataPoints, return with numeric end
    if (startIdx === -1 || endIdx === -1) {
      return {
        ...zone,
        end: zone.end ?? timestamps[timestamps.length - 1],
      };
    }

    // Extend zone to include line segment before (if not first point)
    const expandedStart = startIdx > 0 ? timestamps[startIdx - 1] : zone.start;

    // Extend zone to include line segment after (if not last point)
    const expandedEnd =
      endIdx < timestamps.length - 1
        ? timestamps[endIdx + 1]
        : (zone.end ?? timestamps[timestamps.length - 1]);

    return {
      ...zone,
      start: expandedStart,
      end: expandedEnd,
    };
  });

/** Whether the series' last point falls inside a projected or incomplete zone. */
export const isLastPointProjected = (zones: ChartZones, timestamps: number[]): boolean => {
  const last = timestamps.at(-1);
  return (
    last !== undefined &&
    zones.some(
      ({ start, end, type }) =>
        (type === SeriesDataTypes.Projection || type === SeriesDataTypes.Incomplete) &&
        start <= last &&
        (end === null || last <= end),
    )
  );
};

/** A projected column gets a dashed border and a translucent fill of its `color`. */
const getProjectedColumnStyle = (
  color: ColorType,
): Required<Pick<ColumnZoneOptions, 'color' | 'borderColor' | 'borderWidth' | 'dashStyle'>> => ({
  color: Highcharts.color(color).setOpacity(ProjectedColumnFillOpacity).get(),
  borderColor: color,
  borderWidth: ProjectedColumnBorderWidth,
  dashStyle: 'Dash',
});

/** Columns in a zone get a dashed border and a translucent fill of the series color. */
export const getColumnChartZonesOptions = (
  zones: ColumnChartZones,
  timestamps: number[],
  color: ColorType,
): Pick<SeriesColumnOptions, 'zones' | 'zoneAxis'> => ({
  zoneAxis: 'x',
  zones: zones.flatMap(({ start, end }): ColumnZoneOptions[] => [
    { value: start },
    {
      // A zone excludes the point at its `value`, so it ends at the point after `end`.
      value: end === null ? undefined : timestamps.find((t) => t > end),
      ...getProjectedColumnStyle(color),
    },
  ]),
});

const getLineChartZonesOptions = (
  theme: ChartTheme,
  zones: ChartZones,
  baseType: SeriesDataTypes,
): Pick<SeriesSplineOptions, 'zones' | 'zoneAxis'> => {
  if (!zones.length) {
    return {};
  }
  const result: Array<SeriesZonesOptionsObject> = [];
  const { color: baseColor, dashStyle: baseDashStyle } = getLineStyleOptionsByDataType(
    theme,
    baseType,
  );
  zones.forEach(({ start, end, type }: ChartZoneAnnotation | ChartLastZoneAnnotation, idx) => {
    result.push({
      value: start, // until start, use base styles
      color: baseColor,
      dashStyle: baseDashStyle,
    });
    const { color, dashStyle } = getLineStyleOptionsByDataType(theme, type);
    if (end) {
      // if there is an end to the range, use this style until that point
      result.push({
        value: end,
        color,
        dashStyle,
      });
    } else if (idx < zones.length - 1) {
      throw new Error('Can only have multiple zones when all but the last one have an `end`.');
    } else {
      // this is the last one, and `value: undefined` tells highcharts to use this style for the remainder
      result.push({
        color,
        dashStyle,
      });
    }
  });
  return { zones: result, zoneAxis: 'x' };
};

export default getLineChartZonesOptions;
