import type {
  Chart,
  FormatterCallbackFunction,
  Point,
  SeriesXrangeOptions,
  XrangePointOptionsObject,
} from 'highcharts';
import Highcharts from 'highcharts';
import { getChartColorHexString } from '../color';
import type { ChartTheme } from '../theme/chartTheme';
import type {
  HorizontalBlock,
  HorizontalBlockDataPoint,
  HorizontalBlocks,
  OnHorizontalBlockClick,
} from '../types/LineChart';
import { horizontalBlocksYAxisId } from './yAxisOptions';

export const HORIZONTAL_BLOCK_CLICKABLE_CLASS_NAME = 'highcharts-horizontal-block-clickable';

// Block height as a fraction of the plot height, capped so tall charts don't get
// chunky bars. Highcharts derives the height from `pointRange` on the lane axis.
const BlockHeightFraction = 0.1;
const BlockMaxHeightPx = 14;

// Blocks shorter than this on screen are widened evenly about their center, so a
// block lasting a moment of a long range is still wide enough to hover or click.
const BlockMinWidthPx = 12;

// Clearance between the bottom of a single track's blocks and the x-axis.
// Highcharts centers a block on its `y`, so the lane sits half a block above
// the gap. Once `BlockMaxHeightPx` caps the height the clearance grows past this
// fraction, which only ever moves blocks further off the axis.
const BlockAxisGapFraction = 0.02;

// Multiple tracks are ruled into rows, and a block fills this share of its row
// so the rest pads it evenly from the lines above and below. Once
// `BlockMaxHeightPx` caps the block height, the padding grows instead.
const TrackBlockShareOfRow = 0.75;
const TrackRowFraction = 0.15;
// Clearance between the x-axis and the line under the first row.
const TrackAxisGapFraction = 0.01;

const normalizeBlockDataPoint = <X, BlockMeta>(
  point: HorizontalBlockDataPoint<X, BlockMeta>,
): { start: X; end: X | null; custom?: BlockMeta } =>
  Array.isArray(point) ? { start: point[0], end: point[1] } : point;

const hasDrawableBlock = <X, BlockMeta>({ dataPoints }: HorizontalBlock<X, BlockMeta>): boolean =>
  dataPoints.some((point) => normalizeBlockDataPoint(point).end !== null);

/**
 * The track each category is drawn on, counted up from the x-axis. Multiple
 * tracks give each color the track of its first category; a category without a
 * color is painted from the chart palette, so it never shares a track. A
 * category with nothing to draw takes no track, so it leaves no empty row.
 */
const getTrackIndexes = <X, BlockMeta>({
  type,
  blocks,
}: HorizontalBlocks<X, BlockMeta>): { trackIndexes: number[]; trackCount: number } => {
  if (type === 'single_track') {
    return { trackIndexes: blocks.map(() => 0), trackCount: 1 };
  }

  const trackIndexByColor = new Map<HorizontalBlock<X, BlockMeta>['color'], number>();
  let trackCount = 0;
  const trackIndexes = blocks.map((category) => {
    const { color } = category;
    if (!hasDrawableBlock(category)) {
      return 0;
    }
    if (color === undefined) {
      trackCount += 1;
      return trackCount - 1;
    }
    const existingTrackIndex = trackIndexByColor.get(color);
    if (existingTrackIndex !== undefined) {
      return existingTrackIndex;
    }
    trackIndexByColor.set(color, trackCount);
    trackCount += 1;
    return trackCount - 1;
  });
  return { trackIndexes, trackCount };
};

/**
 * Where each category's blocks sit on the lane axis, which spans the plot
 * height from 0 to 1, and where the lines between multiple tracks fall.
 */
const getTrackLayout = <X, BlockMeta>(
  horizontalBlocks: HorizontalBlocks<X, BlockMeta>,
): {
  trackIndexes: number[];
  blockHeight: number;
  getTrackY: (trackIndex: number) => number;
  boundaries: number[];
} => {
  const { trackIndexes, trackCount } = getTrackIndexes(horizontalBlocks);
  if (horizontalBlocks.type === 'single_track') {
    return {
      trackIndexes,
      blockHeight: BlockHeightFraction,
      getTrackY: () => BlockAxisGapFraction + BlockHeightFraction / 2,
      boundaries: [],
    };
  }

  // Rows shrink only when there are too many to stack within the plot.
  const rowHeight = Math.min(
    TrackRowFraction,
    (1 - TrackAxisGapFraction) / Math.max(1, trackCount),
  );
  return {
    trackIndexes,
    blockHeight: rowHeight * TrackBlockShareOfRow,
    getTrackY: (trackIndex) => TrackAxisGapFraction + (trackIndex + 0.5) * rowHeight,
    boundaries:
      trackCount === 0
        ? []
        : Array.from(
            { length: trackCount + 1 },
            (_, index) => TrackAxisGapFraction + index * rowHeight,
          ),
  };
};

/**
 * Where the lane axis rules a grid line around each of multiple tracks, as
 * fractions of the plot height: one below every row and one above the last, so
 * each track reads as its own row. A single track is left unruled, as it always
 * has been.
 */
export const getHorizontalBlocksTrackBoundaries = <X, BlockMeta>(
  horizontalBlocks: HorizontalBlocks<X, BlockMeta>,
): number[] => getTrackLayout(horizontalBlocks).boundaries;

// An xrange point draws its block as a `rect` inside the point's group.
const getBlockShape = ({ graphic }: Point): Highcharts.SVGElement | undefined => {
  const shape: unknown = graphic && 'rect' in graphic ? graphic.rect : undefined;
  return shape instanceof Highcharts.SVGElement ? shape : undefined;
};

// A 1px grid line is drawn through the middle of a pixel row, at `row + 0.5`.
// Ask the axis for the destination path rather than reading `gridLine.element.getAttribute('d')`:
// Highcharts animates existing grid lines (`gridLine.animate({ d })`) on redraws such as "Reset
// zoom", leaving the DOM `d` attribute at its pre-animation y when `render` fires.
const getGridLineRow = (axis: Highcharts.Axis, position: number): number | undefined => {
  const gridLine = axis.ticks[position]?.gridLine;
  if (!gridLine) {
    return undefined;
  }
  const path = axis.getPlotLinePath({
    value: position,
    lineWidth: gridLine.strokeWidth(),
    force: 'pass',
    acrossPanes: false,
  });
  const firstSegment = path?.[0];
  const y = firstSegment?.[0] === 'M' ? firstSegment[2] : undefined;
  return typeof y === 'number' ? Math.floor(y) : undefined;
};

/**
 * The pixel rows a block of about `height` rows fills to sit midway between the
 * grid lines drawn on `upperLineRow` and `lowerLineRow`. When the rows left
 * over cannot be split evenly, the block grows a row, or loses one when growing
 * would leave it touching a line.
 */
export const centerBlockBetweenLineRows = ({
  upperLineRow,
  lowerLineRow,
  height,
}: {
  upperLineRow: number;
  lowerLineRow: number;
  height: number;
}): { top: number; height: number } => {
  const freeRows = lowerLineRow - upperLineRow - 1;
  let centeredHeight = Math.max(0, Math.min(Math.round(height), freeRows));
  if ((freeRows - centeredHeight) % 2 !== 0) {
    centeredHeight += freeRows - centeredHeight >= 3 ? 1 : -1;
  }
  return { top: upperLineRow + 1 + (freeRows - centeredHeight) / 2, height: centeredHeight };
};

/**
 * Highcharts rounds each block's top edge, its height, and each grid line to
 * whole pixels on its own, so a block in a short row can land a pixel closer
 * to one of its lines than the other. Once a chart with multiple tracks has
 * drawn, this moves every block to the middle of the pixel rows between the
 * lines it was ruled with, growing it a pixel (or trimming one when there is
 * no room) when the space left over cannot be split evenly.
 */
export const centerHorizontalBlocksInTracks = (chart: Chart): void => {
  const laneAxis = chart.yAxis.find(({ options }) => options.id === horizontalBlocksYAxisId);
  const boundaries = laneAxis?.tickPositions;
  if (!laneAxis || !boundaries || boundaries.length < 2) {
    return;
  }

  for (const series of laneAxis.series) {
    for (const point of series.points) {
      const shape = getBlockShape(point);
      const pointY = point.y;
      const height: unknown = point.shapeArgs?.height;
      const rowIndex =
        pointY === undefined || pointY === null
          ? -1
          : boundaries.findIndex(
              (boundary, index) => boundary < pointY && pointY < (boundaries[index + 1] ?? 0),
            );
      const lowerLineRow = getGridLineRow(laneAxis, boundaries[rowIndex] ?? Number.NaN);
      const upperLineRow = getGridLineRow(laneAxis, boundaries[rowIndex + 1] ?? Number.NaN);
      if (
        !shape ||
        typeof height !== 'number' ||
        lowerLineRow === undefined ||
        upperLineRow === undefined
      ) {
        continue;
      }

      // Each redraw puts the block back where Highcharts placed it, and this
      // runs again after it, so the block never stays off center.
      const centered = centerBlockBetweenLineRows({ upperLineRow, lowerLineRow, height });
      shape.attr({ y: centered.top - chart.plotTop, height: centered.height });
    }
  }
};

// When multiple horizontal block tracks share a start `x`, Highcharts' shared/split hover
// collects every same-`x` point into `chart.hoverPoints`, leaving sibling tracks undimmed even
// though the tooltip only shows the hovered block. Isolate `hoverPoints` to the hovered block so
// sibling tracks turn inactive like every other unhovered series.
function isolateHoveredHorizontalBlock(this: Point): void {
  const { chart } = this.series;
  const { hoverPoints } = chart;
  if (!hoverPoints || (hoverPoints.length === 1 && hoverPoints[0] === this)) {
    return;
  }
  for (const point of hoverPoints) {
    if (point !== this) {
      point.setState('');
    }
  }
  hoverPoints.splice(0, hoverPoints.length, this);
  for (const series of chart.series) {
    if (series !== this.series) {
      series.setState('inactive', true);
    }
  }
}

const buildSeriesHorizontalBlocksOptions = <X extends number, BlockMeta = unknown>({
  horizontalBlocks,
  theme,
  blockFormatter,
  onBlockClick,
}: {
  horizontalBlocks: HorizontalBlocks<X, BlockMeta>;
  theme: ChartTheme;
  blockFormatter?: FormatterCallbackFunction<Point>;
  onBlockClick?: OnHorizontalBlockClick<BlockMeta>;
}): SeriesXrangeOptions[] => {
  const results: Array<SeriesXrangeOptions> = [];
  const longestBlockBySeries = new Map<SeriesXrangeOptions, number>();
  const { trackIndexes, blockHeight, getTrackY } = getTrackLayout(horizontalBlocks);

  for (const [categoryIndex, horizontalBlock] of horizontalBlocks.blocks.entries()) {
    const { id, name, color, dataPoints } = horizontalBlock;
    const blocks: Array<{ start: X; end: X; custom?: BlockMeta }> = [];
    const trackY = getTrackY(trackIndexes[categoryIndex] ?? 0);

    for (const point of dataPoints) {
      const { start, end, custom } = normalizeBlockDataPoint(point);
      if (end === null) {
        continue;
      }

      blocks.push({ start, end, custom });
    }

    // Highcharts paints a series' points in data order, so drawing the longest
    // blocks first keeps them from covering shorter ones in the same category.
    blocks.sort((a, b) => b.end - b.start - (a.end - a.start));

    const data: XrangePointOptionsObject[] = blocks.map(({ start, end, custom }) => ({
      x: start,
      x2: end,
      y: trackY,
      ...(custom !== undefined && { custom: { blockMeta: custom } }),
    }));

    const result: SeriesXrangeOptions = {
      id,
      data,
      name,
      type: 'xrange',
      yAxis: horizontalBlocksYAxisId,
      color: color ? getChartColorHexString(color, theme) : undefined,
      // `xrange` defaults to `colorByPoint: true`, which paints every block from
      // the chart palette and forces the series color (and so the legend symbol)
      // to a neutral gray. Color per category instead.
      colorByPoint: false,
      // Keep categories in the same lane instead of splitting the slot into
      // thinner per-series strips.
      grouping: false,
      // On the lane axis these three fix the block height at `blockHeight` of
      // the plot height; the paddings would otherwise shave a column-sized
      // margin off it.
      pointRange: blockHeight,
      groupPadding: 0,
      pointPadding: 0,
      maxPointWidth: BlockMaxHeightPx,
      minPointLength: BlockMinWidthPx,
      // Draw blocks straight to their place rather than animating them there,
      // so a redraw does not animate a block back off the center of its track.
      animationLimit: 1,
      borderWidth: 0,
      showInLegend: true,
      // A block reads as an interval, so it gets its own tooltip content rather
      // than the value-at-an-x content the line series share.
      tooltip: {
        pointFormatter: blockFormatter,
      },
      point: {
        events: {
          mouseOver: isolateHoveredHorizontalBlock,
          ...(onBlockClick && {
            click(this: Point & { x2?: number; options?: { custom?: { blockMeta?: BlockMeta } } }) {
              if (this.x2 === undefined) {
                return;
              }
              onBlockClick({
                seriesName: this.series.name,
                seriesId: this.series.options?.id,
                start: this.x,
                end: this.x2,
                custom: this.options?.custom?.blockMeta,
              });
            },
          }),
        },
      },
      ...(onBlockClick && {
        cursor: 'pointer',
        className: HORIZONTAL_BLOCK_CLICKABLE_CLASS_NAME,
      }),
    };

    results.push(result);
    longestBlockBySeries.set(result, blocks[0] ? blocks[0].end - blocks[0].start : 0);
  }

  // Series with a lower `zIndex` are painted first, so ranking categories by
  // their longest block puts the widest blocks at the back. `results` order is
  // left alone so the legend still follows the order categories were given in.
  // Every value stays negative to keep blocks behind the line and range series.
  const backToFront = [...results].sort(
    (a, b) => (longestBlockBySeries.get(b) ?? 0) - (longestBlockBySeries.get(a) ?? 0),
  );
  backToFront.forEach((series, idx) => {
    series.zIndex = idx - backToFront.length;
  });

  return results;
};

export default buildSeriesHorizontalBlocksOptions;
