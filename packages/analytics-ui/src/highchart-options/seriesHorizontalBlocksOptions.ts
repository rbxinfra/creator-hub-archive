import type {
  FormatterCallbackFunction,
  Point,
  SeriesXrangeOptions,
  XrangePointOptionsObject,
} from 'highcharts';
import { getChartColorHexString } from '../color';
import type { ChartTheme } from '../theme/chartTheme';
import type { HorizontalBlock } from '../types/LineChart';
import { horizontalBlocksYAxisId } from './yAxisOptions';

// Block height as a fraction of the plot height, capped so tall charts don't get
// chunky bars. Highcharts derives the height from `pointRange` on the lane axis.
const BlockHeightFraction = 0.1;
const BlockMaxHeightPx = 14;

// Clearance between the bottom of a block and the x-axis. Highcharts centers a
// block on its `y`, so the lane sits half a block above the gap. Once
// `BlockMaxHeightPx` caps the height the clearance grows past this fraction,
// which only ever moves blocks further off the axis.
const BlockAxisGapFraction = 0.02;
const BlockLaneY = BlockHeightFraction / 2 + BlockAxisGapFraction;

const buildSeriesHorizontalBlocksOptions = <X extends number>({
  horizontalBlocks,
  theme,
  blockFormatter,
}: {
  horizontalBlocks: Array<HorizontalBlock<X>>;
  theme: ChartTheme;
  blockFormatter?: FormatterCallbackFunction<Point>;
}): SeriesXrangeOptions[] => {
  const results: Array<SeriesXrangeOptions> = [];
  const longestBlockBySeries = new Map<SeriesXrangeOptions, number>();

  for (const horizontalBlock of horizontalBlocks) {
    const { id, name, color, dataPoints } = horizontalBlock;
    const blocks: Array<{ start: X; end: X }> = [];

    for (const [start, end] of dataPoints) {
      if (end === null) {
        continue;
      }

      blocks.push({ start, end });
    }

    // Highcharts paints a series' points in data order, so drawing the longest
    // blocks first keeps them from covering shorter ones in the same category.
    blocks.sort((a, b) => b.end - b.start - (a.end - a.start));

    const data: XrangePointOptionsObject[] = blocks.map(({ start, end }) => ({
      x: start,
      x2: end,
      y: BlockLaneY,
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
      // On the lane axis these three fix the block height at
      // `BlockHeightFraction` of the plot height; the paddings would otherwise
      // shave a column-sized margin off it.
      pointRange: BlockHeightFraction,
      groupPadding: 0,
      pointPadding: 0,
      maxPointWidth: BlockMaxHeightPx,
      borderWidth: 0,
      showInLegend: true,
      // A block reads as an interval, so it gets its own tooltip content rather
      // than the value-at-an-x content the line series share.
      tooltip: {
        pointFormatter: blockFormatter,
      },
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
