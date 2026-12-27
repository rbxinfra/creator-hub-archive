import type { GenericSeriesInfo } from '@modules/charts-generic/charts/types/SeriesTypes';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';
import { makeBreakdownOrderingComparator } from '../utils/breakdownValueOrdering';

const sumDataPoints = <T, V extends number>(series: GenericSeriesInfo<T, V>): number =>
  series.dataPoints.reduce((sum, [, value]) => sum + (value ?? 0), 0);

/** Sort chart series by their value rank in each listed breakdown dimension, with totals first. */
const sortRAQIV2SeriesByBreakdowns = <T, V extends number>(
  unsortedSeries: GenericSeriesInfo<T, V>[],
  spec: RAQIV2ChartSpec,
): GenericSeriesInfo<T, V>[] => {
  const sortedSeries = [...unsortedSeries];
  const compareSeries = makeBreakdownOrderingComparator({
    items: sortedSeries,
    dimensions: spec.breakdown ?? [],
    getAggregateValue: sumDataPoints,
  });
  return sortedSeries.sort(compareSeries);
};

export default sortRAQIV2SeriesByBreakdowns;
