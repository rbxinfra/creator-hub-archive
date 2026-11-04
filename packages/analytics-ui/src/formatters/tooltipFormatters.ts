import { useCallback } from 'react';
import type {
  FormatterCallbackFunction,
  Point,
  Pointer,
  Series,
  Tooltip,
  TooltipFormatterCallbackFunction,
} from 'highcharts';
import { getChartThemedColors } from '../color';
import type { ChartTheme } from '../theme/chartTheme';
import useChartTheme from '../theme/useChartTheme';
import { SeriesDataTypes } from '../types/BaseChart';
import type { ChartZones } from '../types/ChartZones';
import { escapeHtmlFn, escapeHtmlString } from '../utils/escape-html';
import sanitizeImageUrl, { sanitizeLinkUrl } from '../utils/sanitize-url';
import { breakpointDown, breakpointUp, getMediaQueryList } from '../utils/useMediaQuery';
import useStableCallback from '../utils/useStableCallback';
import UnicodeTokensForChartFormatters from './unicodeTokensForChartFormatters';

export const highchartsSkipTooltipToken = '';

enum ViewPortSize {
  Small,
  Medium,
  Large,
}

const MaxCharactersFromFormattedKeyByViewPortSize: Record<ViewPortSize, number> = {
  [ViewPortSize.Small]: 30,
  [ViewPortSize.Medium]: 34,
  [ViewPortSize.Large]: 42,
};

type PointFormatterCommonFields = {
  seriesId?: string;
  seriesType?: SeriesDataTypes;
  zones?: ChartZones;
};

type SeriesPointFormatterFields<X extends string | number> = PointFormatterCommonFields & {
  seriesName: string;
  x: X;
};

export type SeriesKeyForPointFormatter<X extends string | number> = (
  fields: SeriesPointFormatterFields<X>,
) => string;

export type SeriesValueForPointFormatter<Y extends number> = (
  fields: PointFormatterCommonFields & {
    y: Y;
  },
) => string;

/**
 * Text shown at the bottom of a tooltip. With a `link`, the text links to it;
 * only `https://` URLs and same-origin paths are kept.
 */
type TooltipMetaText = {
  displayText: string;
  link?: string;
};

/**
 * Formats the text at the bottom of a tooltip. Its fields are those of the
 * point the tooltip is anchored to, the one Highcharts hovered: the column
 * under the cursor, or else the point nearest to it. Returning `undefined`
 * leaves the tooltip at that point without it.
 */
export type TooltipMetaTextFormatter<X extends string | number> = (
  fields: SeriesPointFormatterFields<X>,
) => TooltipMetaText | undefined;

/**
 * Reinterprets a value Highcharts hands us (typed as `any`, `string | number`,
 * or similar) as the concrete type the caller declared via a generic parameter.
 *
 * These formatters are generic over the x/y/slice types purely so callers can
 * describe their own data; Highcharts itself has no knowledge of those types
 * and cannot validate them. Declaring the type is therefore part of the API
 * contract with the caller, not an unchecked guess about runtime shape, so the
 * assertion is confined to this one reviewed helper instead of being repeated
 * at every call site.
 */
// eslint-disable-next-line typescript/no-unsafe-type-assertion -- see above
const asCallerDeclared = <T>(value: unknown): T => value as T;

/**
 * Highcharts types `series.userOptions.custom` as `Record<string, any>`, so
 * reading fields off it spreads `any` through the formatters. Narrow it once,
 * here, and validate the fields we actually depend on.
 */
type SeriesCustomFields = {
  imageUrl?: string;
  seriesType?: SeriesDataTypes;
  zones?: ChartZones;
};

const SERIES_DATA_TYPE_VALUES: ReadonlySet<unknown> = new Set(Object.values(SeriesDataTypes));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isSeriesDataType = (value: unknown): value is SeriesDataTypes =>
  SERIES_DATA_TYPE_VALUES.has(value);

const readSeriesCustomFields = (custom: unknown): SeriesCustomFields => {
  if (!isRecord(custom)) {
    return {};
  }

  const { imageUrl, seriesType, zones } = custom;
  return {
    imageUrl: typeof imageUrl === 'string' ? imageUrl : undefined,
    seriesType: isSeriesDataType(seriesType) ? seriesType : undefined,
    // `zones` is a structural array the chart adapters build; an element-level
    // check would duplicate the type for no practical benefit.
    zones: Array.isArray(zones) ? (zones as ChartZones) : undefined,
  };
};

// Matches `__chip(label)__` markers injected by `decorateTooltipSeriesName`.
// The label is delimited by `[^)]+`, which means chip labels themselves cannot
// contain `)` — a call like `decorateTooltipSeriesName('Series', 'foo)bar')`
// will round-trip as literal text, not as a badge. Callers that need a
// user-controlled chip label should pre-strip parentheses. (This constraint
// is intentional: it also prevents pathological inputs like
// `__chip(<img src=x onerror=alert(1))>__` from tricking the splitter.)
const CHIP_TOKEN_REGEX = /__chip\(([^)]+)\)__/g;

const CHIP_STYLE =
  'display:inline-block;background-color:#696A6D;color:#FFFFFF;font-size:12px;font-weight:600;padding:2px 6px;border-radius:4px;margin-left:4px;vertical-align:baseline;';

type KeySegment = { kind: 'text'; value: string } | { kind: 'chip'; label: string };

/**
 * Decorate a tooltip series name with a chip badge using special syntax
 * @param seriesName - The base series name text
 * @param chipLabel - The label to display in the chip badge
 * @returns Series name with chip syntax appended
 * @example decorateTooltipSeriesName("Series Name", "Noisy") => "Series Name__chip(Noisy)__"
 */
export const decorateTooltipSeriesName = (seriesName: string, chipLabel: string): string => {
  return `${seriesName}__chip(${chipLabel})__`;
};

/**
 * Split a raw (unescaped) formatted-key string into an ordered list of text
 * and chip segments based on `__chip(label)__` markers.
 *
 * Returning segments (rather than a single string) lets the caller escape and
 * truncate each kind independently, so the final HTML is safe regardless of
 * what the upstream formatter produced.
 */
const splitKeyIntoSegments = (rawKey: string): KeySegment[] => {
  const segments: KeySegment[] = [];
  let cursor = 0;
  const regex = new RegExp(CHIP_TOKEN_REGEX.source, 'g');
  let match: RegExpExecArray | null = regex.exec(rawKey);
  while (match !== null) {
    if (match.index > cursor) {
      segments.push({ kind: 'text', value: rawKey.slice(cursor, match.index) });
    }
    segments.push({ kind: 'chip', label: match[1] });
    cursor = match.index + match[0].length;
    match = regex.exec(rawKey);
  }
  if (cursor < rawKey.length) {
    segments.push({ kind: 'text', value: rawKey.slice(cursor) });
  }
  return segments;
};

/**
 * Assemble the final (HTML-safe) key HTML from a raw formatted-key string.
 *
 * - Text segments are truncated against their raw character length (so
 *   truncation math is not thrown off by HTML entities) and then escaped.
 * - Chip labels are always rendered (truncation never drops chips) and are
 *   escaped at the point they are interpolated into the badge HTML. This
 *   makes the function safe regardless of whether the caller pre-escaped.
 */
const buildEscapedKeyWithChips = (rawKey: string, maxTextCharacters: number): string => {
  const segments = splitKeyIntoSegments(rawKey);
  let remaining = maxTextCharacters;
  let truncationApplied = false;
  const parts: string[] = [];

  for (const segment of segments) {
    if (segment.kind === 'chip') {
      parts.push(`<span style="${CHIP_STYLE}">${escapeHtmlString(segment.label)}</span>`);
    } else if (!truncationApplied && remaining > 0) {
      if (segment.value.length <= remaining) {
        parts.push(escapeHtmlString(segment.value));
        remaining -= segment.value.length;
      } else {
        parts.push(`${escapeHtmlString(segment.value.slice(0, remaining))}...`);
        remaining = 0;
        truncationApplied = true;
      }
    }
    // Trailing text segments after truncation are dropped.
  }

  return parts.join('');
};

/**
 * How a row stands out in a tooltip that lists several series: `hovered` for
 * the series under the cursor, `muted` for the others.
 */
type TooltipRowEmphasis = 'hovered' | 'muted';

/**
 * Builds the per-series tooltip HTML.
 *
 * @description Export for testing only.
 *
 * `key` and `value` must already be HTML-escaped. `key` may also contain the
 * trusted chip `<span>` markup produced by `buildEscapedKeyWithChips`, so
 * escaping them here would both be too late for safety and break chip
 * rendering. Escape dynamic values before calling this function.
 */
export const perSeriesHTML = ({
  key,
  value,
  shouldRenderDot,
  theme,
  imageUrl,
  color,
  emphasis,
}: {
  key: string;
  value: string;
  shouldRenderDot: boolean;
  theme: ChartTheme;
  imageUrl?: string;
  color?: Point['color'];
  emphasis?: TooltipRowEmphasis;
}) => {
  // `Point['color']` may also be a gradient or pattern object, which would
  // stringify to `[object Object]`. Only a plain color string is usable here.
  const colorString = typeof color === 'string' ? color : undefined;
  const shouldUseHollowBulletPoint = getChartThemedColors(theme).tooltipBackground === colorString;
  // render a hollowed bullet point if series color is the same as background
  const dotStyle = shouldUseHollowBulletPoint ? '' : `color:${colorString};`;
  const bulletPointUnicode = shouldUseHollowBulletPoint
    ? UnicodeTokensForChartFormatters.HollowBulletPoint
    : UnicodeTokensForChartFormatters.BulletPoint;
  const dot = `<span style="${dotStyle}">${bulletPointUnicode}${UnicodeTokensForChartFormatters.WhiteSpace}</span>`;

  const imageStyle =
    'width: 56px; height: 32px; vertical-align: middle; border: 4px solid white; border-radius: 4px;';
  const safeImageUrl = sanitizeImageUrl(imageUrl);
  const image = safeImageUrl ? `<img src="${safeImageUrl}" alt="" style="${imageStyle}"/>` : '';

  // use image as key if a safe imageUrl is provided
  const keyStyle = `font-weight: 600;`;
  const formattedKey = `<span style="${keyStyle}">${shouldRenderDot ? dot : ''}${image || key}</span>`;

  const valueStyle = emphasis === 'hovered' ? ' style="font-weight:600;"' : '';
  const formattedValue = `<span${valueStyle}>${value}</span>`;

  const mutedStyle = emphasis === 'muted' ? 'opacity:0.7;' : '';
  const containerStyle = `display:inline-flex;justify-content:space-between;flex-grow:1;font-size:11px;width:100%;align-items:center;${mutedStyle}`;
  return `<div><span style="${containerStyle}">${formattedKey}${UnicodeTokensForChartFormatters.FigureSpace}${formattedValue}</span></div>`;
};

// Runs for every point in a tooltip, so it stops at the second series instead of copying the list.
const hasSeveralSeriesWithData = (allSeries: readonly Series[]): boolean => {
  let hasSeriesWithData = false;
  for (const { data } of allSeries) {
    if (data.length > 0) {
      if (hasSeriesWithData) {
        return true;
      }
      hasSeriesWithData = true;
    }
  }
  return false;
};

// Tooltips format on hover, so they read the viewport then instead of re-rendering the chart
// whenever it crosses a breakpoint.
const matchesMediaQuery = (query: string): boolean => getMediaQueryList(query)?.matches ?? false;

/**
 * Highcharts tracks columns by the shape under the cursor (`directTouch`) and
 * flags on the pointer whether the cursor is on one, but types neither field.
 */
type HoverTrackingChart = {
  hoverPoint: (Point & { series: Series & { directTouch?: boolean } }) | null;
  hoverPoints: Point[] | null;
  pointer?: Pointer & { isDirectTouch?: boolean };
};

/**
 * The point a tooltip listing several series singles out, if any.
 *
 * Highcharts picks the hovered point before the tooltip formats: the column
 * under the cursor, or else the point nearest to it. Once the cursor has left
 * every column, a column it still picks is only the nearest one in the series
 * last hovered, so it is not singled out.
 */
const getEmphasizedTooltipPoint = ({
  hoverPoint,
  hoverPoints,
  pointer,
}: HoverTrackingChart): Point | undefined => {
  if (!hoverPoint || !hoverPoints || hoverPoints.length < 2 || !hoverPoints.includes(hoverPoint)) {
    return undefined;
  }
  if (hoverPoint.series.directTouch && !pointer?.isDirectTouch) {
    return undefined;
  }
  return hoverPoint;
};

/**
 * Formats the meta text of a tooltip listing `points`, in the order its rows
 * show them, with the fields of the point Highcharts hovered, or of the top
 * row when that one is not among them.
 */
const formatMetaTextForPoints = <X extends string | number>(
  formatMetaText: TooltipMetaTextFormatter<X>,
  { hoverPoint }: HoverTrackingChart,
  points: readonly Point[],
): TooltipMetaText | undefined => {
  const point = hoverPoint && points.includes(hoverPoint) ? hoverPoint : points[0];
  if (!point) {
    return undefined;
  }

  const { custom, id } = point.series.userOptions;
  const { seriesType, zones } = readSeriesCustomFields(custom);
  return formatMetaText({
    seriesName: point.series.name,
    seriesType,
    x: asCallerDeclared<X>(point.name ?? point.x),
    seriesId: id,
    zones,
  });
};

const META_TEXT_STYLE = 'margin-top:4px;font-size:11px;';
const META_TEXT_LINK_STYLE = 'color:inherit;text-decoration:underline;';

/**
 * Builds the HTML of a tooltip's meta text, set apart from the rows above it.
 * Its text is escaped, and a link that fails `sanitizeLinkUrl` leaves the text
 * unlinked.
 *
 * @description Export for testing only.
 */
export const metaTextHTML = (metaText: TooltipMetaText | undefined): string => {
  if (!metaText?.displayText) {
    return '';
  }

  const text = escapeHtmlString(metaText.displayText);
  const href = sanitizeLinkUrl(metaText.link);
  const content = href
    ? `<a href="${href}" target="_blank" rel="noopener noreferrer" style="${META_TEXT_LINK_STYLE}">${text}</a>`
    : text;
  return `<div style="${META_TEXT_STYLE}">${content}</div>`;
};

/**
 * Lays out the per-series rows of a tooltip in two columns, the first one
 * holding the rows before `boundary`.
 */
const twoColumnsHTML = (seriesTooltips: readonly string[], boundary: number): string =>
  `<div>${seriesTooltips.slice(0, boundary).join('')}</div><div>${seriesTooltips.slice(boundary).join('')}</div>`;

/**
 * A tooltip with meta text is one Highcharts label rather than split
 * callouts. Only for a label that is not split does Highcharts cover the gap
 * between the hovered point and the tooltip, so the pointer can cross it to
 * the link without hovering other points. The x value heads the label, the
 * series rows follow, and the meta text closes it. Small viewports get one
 * column, so the label covers less of the chart.
 */
const tooltipWithMetaTextHTML = ({
  formattedX,
  seriesTooltips,
  boundary,
  metaText,
  containerStyle,
}: {
  formattedX: string;
  seriesTooltips: readonly string[];
  boundary: number;
  metaText: TooltipMetaText | undefined;
  containerStyle: string;
}): string => {
  const rows = matchesMediaQuery(breakpointUp('Medium'))
    ? `<div style="display:flex;column-gap:8px;">${twoColumnsHTML(seriesTooltips, boundary)}</div>`
    : `<div>${seriesTooltips.join('')}</div>`;
  const header = formattedX ? `<div>${formattedX}</div>` : '';
  // The outside tooltip container turns pointer events off, and children inherit it.
  return `<div style="${containerStyle}pointer-events:auto;">${header}${rows}${metaTextHTML(metaText)}</div>`;
};

const maxNumberOfSeriesInTooltip = 10;

/**
 * Blanks the entries of the points past the cap. When the emphasized point is
 * one of them, it takes the last place instead, so the series under the
 * cursor is never missing from its own tooltip. Entries past `points`, such as
 * the footer, are kept.
 */
const capSeriesTooltips = (
  seriesTooltips: readonly string[],
  points: readonly Point[],
  emphasizedPoint: Point | undefined,
): string[] => {
  const emphasizedIndex = emphasizedPoint ? points.indexOf(emphasizedPoint) : -1;
  const numberOfOtherSeriesShown =
    emphasizedIndex >= maxNumberOfSeriesInTooltip
      ? maxNumberOfSeriesInTooltip - 1
      : maxNumberOfSeriesInTooltip;
  return seriesTooltips.map((seriesTooltip, idx) =>
    idx < numberOfOtherSeriesShown || idx === emphasizedIndex || idx >= points.length
      ? seriesTooltip
      : highchartsSkipTooltipToken,
  );
};

export const usePerSeriesTooltipPointFormatter = <X extends string | number, Y extends number>({
  formatSeriesKeyForPoint: givenFormatSeriesKeyForPoint,
  formatSeriesValueForPoint: givenFormatSeriesValueForPoint,
}: {
  formatSeriesKeyForPoint: SeriesKeyForPointFormatter<X>;
  formatSeriesValueForPoint: SeriesValueForPointFormatter<Y>;
}): FormatterCallbackFunction<Point> => {
  const formatSeriesKeyForPoint = useStableCallback(givenFormatSeriesKeyForPoint);
  const formatSeriesValueForPoint = useStableCallback(givenFormatSeriesValueForPoint);
  const theme = useChartTheme();

  return useCallback(
    function perSeriesFormatter(this: Point) {
      const { x, y, color, series, name } = this;
      if (y === null || y === undefined) {
        return highchartsSkipTooltipToken;
      }

      const { custom, id } = series.userOptions;
      const { imageUrl, seriesType, zones } = readSeriesCustomFields(custom);

      // Do not render dot if there's only one series in the chart
      const shouldRenderDot = hasSeveralSeriesWithData(series.chart.series);

      // A hovered point drawn by another formatter, such as a range band, has
      // no row here to stand out, so muting the rows would leave none that does.
      const emphasizedSeriesOptions = getEmphasizedTooltipPoint(series.chart)?.series.userOptions;
      let emphasis: TooltipRowEmphasis | undefined;
      if (
        emphasizedSeriesOptions &&
        'tooltip' in emphasizedSeriesOptions &&
        emphasizedSeriesOptions.tooltip?.pointFormatter === perSeriesFormatter
      ) {
        emphasis = series.chart.hoverPoint === this ? 'hovered' : 'muted';
      }

      // NOTE: we intentionally do NOT escape the formatter output up front.
      // `buildEscapedKeyWithChips` splits the string into text and chip
      // segments and escapes each one at the point it is assembled into HTML.
      // This keeps XSS safety local to the segment builder and makes
      // truncation operate on real character counts (not HTML entities).
      const rawKey = formatSeriesKeyForPoint({
        seriesName: series.name,
        seriesType,
        x: asCallerDeclared<X>(name ?? x),
        seriesId: id,
        zones,
      });

      // Sometimes there are really long series name, we need to truncate it so that tooltip
      // doesn't get too wide and gets cutoff from the screen
      let maxTextCharacters = Number.POSITIVE_INFINITY;
      if (matchesMediaQuery(breakpointDown('Medium'))) {
        maxTextCharacters = MaxCharactersFromFormattedKeyByViewPortSize[ViewPortSize.Small];
      } else if (matchesMediaQuery(breakpointDown('Large'))) {
        maxTextCharacters = MaxCharactersFromFormattedKeyByViewPortSize[ViewPortSize.Medium];
      } else if (matchesMediaQuery(breakpointDown('XLarge'))) {
        maxTextCharacters = MaxCharactersFromFormattedKeyByViewPortSize[ViewPortSize.Large];
      }

      const finalKey = buildEscapedKeyWithChips(rawKey, maxTextCharacters);

      return perSeriesHTML({
        key: finalKey,
        value: escapeHtmlFn(formatSeriesValueForPoint)({
          y: asCallerDeclared<Y>(y),
          seriesType,
          seriesId: id,
          zones,
        }),
        theme,
        color,
        imageUrl,
        shouldRenderDot,
        emphasis,
      });
    },
    [formatSeriesKeyForPoint, formatSeriesValueForPoint, theme],
  );
};

export type RangePointFormatterFn<RangeTag, X> = ({
  top,
  bottom,
  tag,
  x,
}: {
  top: number;
  bottom: number;
  tag?: RangeTag;
  x: X;
}) => {
  rangeKey?: string;
  rangeValue: string;
};

export const getRangePointFormatter = <RangeTag, X>({
  formatRange,
}: {
  formatRange: RangePointFormatterFn<RangeTag, X>;
}): FormatterCallbackFunction<Point> => {
  function tooltipFormatter(this: Point & { low?: number; high?: number }) {
    const { low: top, high: bottom, options, x } = this;
    if (top === undefined || bottom === undefined) {
      return highchartsSkipTooltipToken;
    }

    const { rangeKey, rangeValue } = formatRange({
      top,
      bottom,
      tag: asCallerDeclared<RangeTag | undefined>(options.custom?.tag),
      x: asCallerDeclared<X>(x),
    });

    return `<div style="font-weight:600;">${escapeHtmlString(rangeKey ?? '')}</div>${escapeHtmlString(
      rangeValue,
    )}`;
  }
  return tooltipFormatter;
};

/**
 * Horizontal blocks describe an interval rather than a value at an x, so their
 * tooltip pairs the category name with the block's formatted start and end.
 */
export const getHorizontalBlockPointFormatter = ({
  formatX,
  theme,
}: {
  formatX: (x: string | number) => string;
  theme: ChartTheme;
}): FormatterCallbackFunction<Point> => {
  function horizontalBlockPointFormatter(this: Point & { x2?: number }) {
    const { x, x2, color, series } = this;
    if (x2 === undefined) {
      return highchartsSkipTooltipToken;
    }

    const { WhiteSpace, EnDash } = UnicodeTokensForChartFormatters;
    const formatXForBlock = escapeHtmlFn(formatX);
    return perSeriesHTML({
      key: escapeHtmlString(series.name),
      value: `${formatXForBlock(x)}${WhiteSpace}${EnDash}${WhiteSpace}${formatXForBlock(x2)}`,
      shouldRenderDot: true,
      theme,
      color,
    });
  }
  return horizontalBlockPointFormatter;
};

// Horizontal blocks are the only `xrange` series a line chart draws.
const isHorizontalBlockPoint = (point?: Point): boolean => point?.series.type === 'xrange';

/**
 * Takes down the x-value callout of a split tooltip.
 *
 * A blank header entry only stops Highcharts from drawing a new one — the
 * callout lives on the tooltip rather than on a series, and `cleanSplit` walks
 * only the series labels, so the one left over from a previous hover stays on
 * screen. Highcharts does not expose the reference, hence the structural type;
 * clearing it lets Highcharts build a fresh callout when one is next needed.
 */
const removeSplitTooltipHeader = (tooltip: Tooltip & { tt?: { destroy: () => void } }): void => {
  tooltip.tt?.destroy();
  tooltip.tt = undefined;
};

export const useTooltipContainerStyle = () => {
  const theme = useChartTheme();
  const { tooltipBackground } = getChartThemedColors(theme);
  const style = `background-color:${tooltipBackground};border-radius:4px;padding-top:4px;padding-bottom:4px;padding-left:6px;padding-right:6px;line-height:1.6;`;
  return style;
};

const formatNoMetaText = () => undefined;

/**
 * `useStableCallback` for an optional meta text formatter, keeping whether one
 * was given: its presence switches the tooltip to a single label.
 */
const useStableMetaTextFormatter = <X extends string | number>(
  formatMetaText: TooltipMetaTextFormatter<X> | undefined,
): TooltipMetaTextFormatter<X> | undefined => {
  const stableFormatMetaText = useStableCallback(formatMetaText ?? formatNoMetaText);
  return formatMetaText ? stableFormatMetaText : undefined;
};

export const useLineChartTooltipFormatter = <X extends string | number>({
  formatX: givenFormatX,
  formatMetaText: givenFormatMetaText,
}: {
  formatX: (x: string | number) => string;
  formatMetaText?: TooltipMetaTextFormatter<X>;
}): TooltipFormatterCallbackFunction => {
  const tooltipBackgroundStyle = useTooltipContainerStyle();
  const formatX = useStableCallback(givenFormatX);
  const formatMetaText = useStableMetaTextFormatter(givenFormatMetaText);

  // LineChart tooltip is rendered in two moodes - shared and non-shared
  // 1. shared mode - when there are more than 6 categories in the chart. Render all per series tooltip in
  //    in a shared tooltip container with two columns.
  // 2. non-shared mode - when there are less than 6 categories in the chart. Render each per-series tooltip
  //    in a separate tooltip container.
  // Notice if view port(not chart size) is small, always render in non-shared mode. This is because shared tooltip
  // container can occupy a relative large area which obstructs the chart in small view port.
  // A `formatMetaText` always renders in shared mode, in a single label (see `tooltipWithMetaTextHTML`).

  return useCallback(
    function tooltipFormatter(this: Point, tooltip: Tooltip) {
      const { x } = this;
      // Highcharts refreshes a split tooltip with every point sharing the
      // hovered x, and with the hovered point alone when the tooltip is neither
      // split nor shared.
      const points = tooltip.chart.hoverPoints ?? [this];

      // A horizontal block is a labelled interval, not a value at an x, so it
      // does not belong in the list of series values: its entry there carries
      // no value, and a block start that lines up with a data point drags the
      // whole series list into the hovered block's tooltip. A hovered block
      // gets a callout of its own instead, and blocks stay out of the tooltip
      // the rest of the time.
      const hoveredBlockIndex = points.findIndex(
        (point) => point === tooltip.chart.hoverPoint && isHorizontalBlockPoint(point),
      );
      const hasHoveredBlock = hoveredBlockIndex !== -1;
      if (hasHoveredBlock) {
        removeSplitTooltipHeader(tooltip);
      }

      // 1. Identify the number of categories in the chart
      const numberOfCategories = points.filter((point: Point) => {
        const { seriesType } = readSeriesCustomFields(point.series.userOptions.custom);
        return seriesType === SeriesDataTypes.Total || seriesType === SeriesDataTypes.Normal;
      }).length;
      const shouldRenderPerSeriesTooltipInOneCallout =
        !hasHoveredBlock &&
        (formatMetaText !== undefined ||
          (numberOfCategories > 6 && matchesMediaQuery(breakpointUp('Medium'))));

      // 2. If it should render in shared tooltip, sort the points by y value so that they are not jumbled in
      //    shared tooltip container.
      let formatterPoints = points;
      if (shouldRenderPerSeriesTooltipInOneCallout && points.length) {
        formatterPoints = [...points].sort((a: Point, b: Point) => {
          if (a.y == null && b.y == null) {
            return 0;
          }
          if (a.y != null && b.y != null) {
            return b.y - a.y;
          }
          return a.y == null ? 1 : -1;
        });
      }

      // 3. call tooltip.defaultFormatter to get per-Series formatted tooltip
      // `defaultFormatter` only reads own data properties off its `this`, so the
      // dropped `Point` prototype is intentional here; preserving it would change
      // what Highcharts sees.
      // eslint-disable-next-line typescript/no-misused-spread -- see above
      const tooltipFormatterContext = { ...this, points: formatterPoints };
      const formattedTooltips = tooltip.defaultFormatter.call(tooltipFormatterContext, tooltip);

      if (Array.isArray(formattedTooltips)) {
        const formattedX = x === undefined ? highchartsSkipTooltipToken : escapeHtmlFn(formatX)(x);
        const formattedXWithBackground = formattedX
          ? `<div style="${tooltipBackgroundStyle}">${formattedX}</div>`
          : formattedX;
        const [, ...perSeriesTooltips] = formattedTooltips;
        // The cap keeps a crowded x from stacking callouts down the chart. A
        // hovered block renders a single callout, so it keeps every entry and
        // stays visible however many series share its position.
        const tooltipWithoutX = hasHoveredBlock
          ? perSeriesTooltips
          : capSeriesTooltips(
              perSeriesTooltips,
              formatterPoints,
              getEmphasizedTooltipPoint(tooltip.chart),
            );

        if (!shouldRenderPerSeriesTooltipInOneCallout) {
          return [
            // The x value belongs to the series list, so a hovered block shows
            // its own interval instead.
            hasHoveredBlock ? highchartsSkipTooltipToken : formattedXWithBackground,
            // Highcharts pairs callout `i` with point `i - 1` and skips the
            // empty ones, so blanking an entry drops its callout while the rest
            // stay anchored to their own point.
            ...tooltipWithoutX.map((perSeriesTooltip, idx) => {
              const shouldRender = hasHoveredBlock
                ? idx === hoveredBlockIndex
                : !isHorizontalBlockPoint(formatterPoints[idx]);
              return perSeriesTooltip && shouldRender
                ? `<div style="${tooltipBackgroundStyle}">${perSeriesTooltip}</div>`
                : highchartsSkipTooltipToken;
            }),
          ];
        }

        const seriesTooltips = tooltipWithoutX.filter(
          (perSeriesTooltip, idx) =>
            perSeriesTooltip && !isHorizontalBlockPoint(formatterPoints[idx]),
        );
        const boundary = Math.floor(seriesTooltips.length / 2);

        if (formatMetaText) {
          return tooltipWithMetaTextHTML({
            formattedX,
            seriesTooltips,
            boundary,
            metaText: formatMetaTextForPoints(
              formatMetaText,
              tooltip.chart,
              formatterPoints.filter((point) => !isHorizontalBlockPoint(point)),
            ),
            containerStyle: tooltipBackgroundStyle,
          });
        }

        return [
          formattedXWithBackground,
          `<div style="display:flex;column-gap:8px;${tooltipBackgroundStyle}">${twoColumnsHTML(seriesTooltips, boundary)}</div>`,
        ];
      }

      return formattedTooltips;
    },
    [formatMetaText, formatX, tooltipBackgroundStyle],
  );
};

/** A point in a shared tooltip, which lists every line at the hovered x. */
export type SharedTooltipPoint = {
  x: number;
  y: number | null;
  seriesId: string | undefined;
  seriesName: string;
  /** Whether this is the point under the pointer. Its row is emphasized. */
  isHovered: boolean;
};

/** One row of a shared tooltip, as plain text. The chart escapes it. */
export type SharedTooltipRow = {
  label: string;
  value: string;
  /** Further facts about the point, shown after the value. */
  details?: string[];
};

export type SharedTooltipRowFormatter = (point: SharedTooltipPoint) => SharedTooltipRow | null;

const sharedTooltipDetailSeparator = ' · ';

/**
 * A tooltip that lists every line at the hovered x in one label, one row per line as formatted by
 * `formatRow`, in series order. A row of `null` is left out, as are bands and other series that
 * aren't lines.
 */
export const useSharedLineChartTooltipFormatter = ({
  formatX: givenFormatX,
  formatRow: givenFormatRow,
}: {
  formatX: (x: string | number) => string;
  formatRow: SharedTooltipRowFormatter;
}): TooltipFormatterCallbackFunction => {
  const theme = useChartTheme();
  const tooltipBackgroundStyle = useTooltipContainerStyle();
  const formatX = useStableCallback(givenFormatX);
  const formatRow = useStableCallback(givenFormatRow);

  return useCallback(
    function sharedTooltipFormatter(this: Point, tooltip: Tooltip) {
      const { chart } = tooltip;
      const points = (chart.hoverPoints ?? [this])
        .filter((point) => point.series.type === 'spline' || point.series.type === 'line')
        .sort((a, b) => a.series.index - b.series.index);
      const rows = points.flatMap((point) => {
        const row = formatRow({
          x: point.x,
          y: point.y ?? null,
          seriesId: point.series.options.id,
          seriesName: point.series.name,
          isHovered: chart.hoverPoint === point,
        });
        if (!row) {
          return [];
        }
        const details = row.details?.length
          ? `${UnicodeTokensForChartFormatters.FigureSpace}<span style="opacity:0.7;">${escapeHtmlString(
              row.details.join(sharedTooltipDetailSeparator),
            )}</span>`
          : '';
        return [
          perSeriesHTML({
            key: escapeHtmlString(row.label),
            value: `${escapeHtmlString(row.value)}${details}`,
            shouldRenderDot: true,
            theme,
            color: point.color,
            emphasis: chart.hoverPoint === point ? 'hovered' : undefined,
          }),
        ];
      });
      if (!rows.length) {
        return false;
      }
      const formattedX = this.x === undefined ? '' : escapeHtmlString(formatX(this.x));
      return `<div style="${tooltipBackgroundStyle}">${formattedX ? `<div>${formattedX}</div>` : ''}${rows.join('')}</div>`;
    },
    [formatRow, formatX, theme, tooltipBackgroundStyle],
  );
};

export const useColumnChartTooltipFormatter = <X extends string | number>({
  formatX: givenFormatX,
  formatMetaText: givenFormatMetaText,
}: {
  formatX: (x: string | number) => string;
  formatMetaText?: TooltipMetaTextFormatter<X>;
}): TooltipFormatterCallbackFunction => {
  const tooltipBackgroundStyle = useTooltipContainerStyle();
  const formatX = useStableCallback(givenFormatX);
  const formatMetaText = useStableMetaTextFormatter(givenFormatMetaText);

  // ColumnChart tooltip is also rendered in two moodes - shared and non-shared (see LineChart tooltip for details)
  // The difference is that 'Total' series tooltip is always on top.

  return useCallback(
    function tooltipFormatter(this: Point, tooltip: Tooltip) {
      const { x } = this;
      const points = tooltip.chart.hoverPoints ?? undefined;

      // 1. Check if we should render tooltip in shared tooltip container
      const numberOfCategories = points?.length ?? 0;
      const shouldRenderPerSeriesTooltipInOneCallout =
        formatMetaText !== undefined ||
        (numberOfCategories > 6 && matchesMediaQuery(breakpointUp('Medium')));

      // 2. Pull 'Total' point on top
      let sortedPoints = points;
      if (points?.length) {
        sortedPoints = [...points].sort((a: Point, b: Point) => {
          const { seriesType: seriesTypeA } = readSeriesCustomFields(a.series.options.custom);
          const { seriesType: seriesTypeB } = readSeriesCustomFields(b.series.options.custom);
          if (seriesTypeA === seriesTypeB) {
            return 0;
          }
          if (seriesTypeA === SeriesDataTypes.Total) {
            return -1;
          }
          return 1;
        });
      }

      // 3. call tooltip.defaultFormatter to get per-Series formatted tooltip
      // See the note in `useLineChartTooltipFormatter`: dropping the `Point`
      // prototype is intentional for the `defaultFormatter` context object.
      // eslint-disable-next-line typescript/no-misused-spread -- see above
      const tooltipFormatterContext = { ...this, points: sortedPoints };
      const formattedTooltips = tooltip.defaultFormatter.call(tooltipFormatterContext, tooltip);

      if (Array.isArray(formattedTooltips)) {
        const formattedX = x === undefined ? highchartsSkipTooltipToken : escapeHtmlFn(formatX)(x);
        const formattedXWithBackground = formattedX
          ? `<div style="${tooltipBackgroundStyle}">${formattedX}</div>`
          : formattedX;

        const [, ...perSeriesTooltips] = formattedTooltips;
        const cappedTooltips = capSeriesTooltips(
          perSeriesTooltips,
          sortedPoints ?? [],
          getEmphasizedTooltipPoint(tooltip.chart),
        );

        if (!shouldRenderPerSeriesTooltipInOneCallout) {
          // Highcharts pairs callout `i` with point `i - 1` in the order it hovered them and skips
          // the empty ones, so each entry, blank or not, goes back to its own point's place.
          return [
            formattedXWithBackground,
            ...(points ?? []).map((point) => {
              const perSeriesTooltip = cappedTooltips[sortedPoints?.indexOf(point) ?? -1];
              return perSeriesTooltip
                ? `<div style="${tooltipBackgroundStyle}">${perSeriesTooltip}</div>`
                : highchartsSkipTooltipToken;
            }),
          ];
        }

        const tooltipWithoutX = cappedTooltips.filter(Boolean);

        const boundary = Math.ceil(tooltipWithoutX.length / 2);

        if (formatMetaText) {
          return tooltipWithMetaTextHTML({
            formattedX,
            seriesTooltips: tooltipWithoutX,
            boundary,
            metaText: formatMetaTextForPoints(formatMetaText, tooltip.chart, sortedPoints ?? []),
            containerStyle: tooltipBackgroundStyle,
          });
        }

        return [
          formattedXWithBackground,
          `<div style="display:flex;column-gap:8px;${tooltipBackgroundStyle}">${twoColumnsHTML(tooltipWithoutX, boundary)}</div>`,
        ];
      }

      return formattedTooltips;
    },
    [formatMetaText, formatX, tooltipBackgroundStyle],
  );
};

export const useBarChartTooltipFormatter = useColumnChartTooltipFormatter;

export type MapSeriesPointFormatter = ({
  hcKey,
  seriesName,
}: {
  hcKey: string;
  seriesName: string;
}) => string;

export const useMapChartTooltipFormatter = ({
  formatPoint: givenFormatPoint,
}: {
  formatPoint: MapSeriesPointFormatter;
}): TooltipFormatterCallbackFunction => {
  const tooltipBackgroundStyle = useTooltipContainerStyle();
  const formatPoint = useStableCallback(givenFormatPoint);

  return useCallback(
    function tooltipFormatter(this: Point & { 'hc-key'?: string; value?: number | null }) {
      const { series, 'hc-key': hcKey, value } = this;

      if (value === null || value === undefined || hcKey === undefined) {
        return highchartsSkipTooltipToken;
      }

      return `<div style="${tooltipBackgroundStyle}">${escapeHtmlFn(formatPoint)({
        hcKey,
        seriesName: series.name,
      })}</div>`;
    },
    [formatPoint, tooltipBackgroundStyle],
  );
};

type PieSliceFormatterFields<SliceName extends string, Y extends number> = {
  sliceName: SliceName;
  sliceValue: Y;
  percentage: number;
};

export type PieSliceFormatter<SliceName extends string, Y extends number> = (
  fields: PieSliceFormatterFields<SliceName, Y>,
) => string;

/**
 * Formats the text at the bottom of a pie slice's tooltip. Returning
 * `undefined` leaves that slice's tooltip without it.
 */
export type PieSliceMetaTextFormatter<SliceName extends string, Y extends number> = (
  fields: PieSliceFormatterFields<SliceName, Y>,
) => TooltipMetaText | undefined;

/** Builds the meta text HTML for a pie slice, or nothing for a point that is not one. */
export const pieSliceMetaTextHTML = <SliceName extends string, Y extends number>(
  formatMetaText: PieSliceMetaTextFormatter<SliceName, Y>,
  { name, y, percentage }: Point,
): string => {
  if (!name || y == null || percentage == null) {
    return '';
  }
  return metaTextHTML(
    formatMetaText({
      sliceName: asCallerDeclared<SliceName>(name),
      sliceValue: asCallerDeclared<Y>(y),
      percentage,
    }),
  );
};

export const usePieChartTooltipPointFormatter = <SliceName extends string, Y extends number>({
  formatSeriesKeyForSlice: givenFormatSeriesKeyForSlice,
  formatSeriesValueForSlice: givenFormatSeriesValueForSlice,
}: {
  formatSeriesKeyForSlice: PieSliceFormatter<SliceName, Y>;
  formatSeriesValueForSlice: PieSliceFormatter<SliceName, Y>;
}): FormatterCallbackFunction<Point> => {
  const theme = useChartTheme();
  const formatSeriesKeyForSlice = useStableCallback(givenFormatSeriesKeyForSlice);
  const formatSeriesValueForSlice = useStableCallback(givenFormatSeriesValueForSlice);

  return useCallback(
    function pieSliceFormatter(this: Point) {
      const { name, y, percentage, color } = this;
      if (!name || y == null || percentage == null) {
        return highchartsSkipTooltipToken;
      }

      const formattedKey = escapeHtmlFn(formatSeriesKeyForSlice)({
        sliceName: asCallerDeclared<SliceName>(name),
        sliceValue: asCallerDeclared<Y>(y),
        percentage,
      });

      const formattedValue = escapeHtmlFn(formatSeriesValueForSlice)({
        sliceName: asCallerDeclared<SliceName>(name),
        sliceValue: asCallerDeclared<Y>(y),
        percentage,
      });

      return perSeriesHTML({
        key: formattedKey,
        value: formattedValue,
        shouldRenderDot: true, // Always show dot for pie slices
        theme,
        color,
      });
    },
    [formatSeriesKeyForSlice, formatSeriesValueForSlice, theme],
  );
};
