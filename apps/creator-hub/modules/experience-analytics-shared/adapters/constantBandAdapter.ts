import type { TRangeBenchmarkSpec } from '@modules/charts-generic/charts/types/RangeBenchmarkSpec';
import type { TimeSeriesSplineChartSpec } from '@modules/charts-generic/charts/types/TimeSeriesSplineChartTypes';
import type { TagFormatterFn } from '@modules/charts-generic/charts/types/TimeSeriesTypes';
import type { ConstantBandConfig } from '../types/RAQIV2ChartConfig';
import type { RAQIV2TranslationDependencies } from '../types/RAQIV2DimensionRenderer';

// `DataPoint<X, Y>` is `[X, Y | null, ...unknown[]]`, so annotating the `map`
// callbacks keeps the literals as tuples instead of widening them to arrays.
type BandPoint = [number, number];
type BandTag = [number, TagFormatterFn];

/**
 * Projects a {@link ConstantBandConfig} onto the same `TRangeBenchmarkSpec`
 * shape the analytics-benchmark adapter produces, so a fixed band reuses the
 * existing `areasplinerange` rendering and range tooltip rather than
 * introducing a second band mechanism.
 *
 * The band is flat by construction: every timestamp on the main chart gets the
 * same `low`/`high` pair. Anchoring to `chart.timestamps` rather than the
 * time-axis bounds keeps the band exactly co-extensive with the plotted data,
 * so it never extends past the last day the metric actually has.
 *
 * Returns `undefined` — meaning "draw no band" — when there is nothing to span
 * or nothing to compare against.
 *
 * A non-positive `high` also draws nothing. The bounds can come from operational
 * config, so this is the off switch: without it, zeroed bounds would draw a
 * degenerate band along the axis instead of removing it.
 */
const constantBandAdapter = (
  chart: TimeSeriesSplineChartSpec,
  config: ConstantBandConfig | undefined,
  translationDependencies: RAQIV2TranslationDependencies,
): TRangeBenchmarkSpec | undefined => {
  if (!config || chart.timestamps.length === 0 || chart.series.length === 0) {
    return undefined;
  }

  if (config.high <= 0) {
    return undefined;
  }

  const label = config.label(translationDependencies);
  // The range tooltip takes its heading from the hovered point's tag, so the
  // band's name has to be repeated per point to appear there at all.
  const tag: TagFormatterFn = () => label;

  return {
    name: label,
    range: {
      name: label,
      // The band means the same thing for every series, so it must not inherit
      // the visibility of whichever breakdown series happens to be plotted last.
      linkToPreviousSeries: false,
      topDataPoints: chart.timestamps.map((timestamp): BandPoint => [timestamp, config.high]),
      bottomDataPoints: chart.timestamps.map((timestamp): BandPoint => [timestamp, config.low]),
      tags: chart.timestamps.map((timestamp): BandTag => [timestamp, tag]),
    },
    formatter: ({ bottom, top }) => config.tooltip(translationDependencies, { bottom, top }),
  };
};

export default constantBandAdapter;
