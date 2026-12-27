import type { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import type { SeriesIntervalMeaning } from '@modules/charts-generic/enums/SeriesIntervalMeaning';

const raqiV2MetricGranularityToSeriesIntervalMeaning = (
  granularity: RAQIV2MetricGranularity,
): SeriesIntervalMeaning => granularity;

export default raqiV2MetricGranularityToSeriesIntervalMeaning;
