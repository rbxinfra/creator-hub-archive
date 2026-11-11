import type { RAQIV2QueryResult } from '@modules/clients/analytics';

const sliceRAQIV2QueryResultByTimeRange = (
  result: RAQIV2QueryResult,
  startTime: Date,
  endTime: Date,
): RAQIV2QueryResult => {
  if (!result.values) {
    return {};
  }
  const startTimestamp = startTime.getTime();
  const endTimestamp = endTime.getTime();
  return {
    values: result.values.map((metricValue) => ({
      // Clone rows so slicing one response into multiple windows doesn't share
      // breakdown-row references across slices.
      breakdownValue: metricValue.breakdownValue?.map((value) => ({ ...value })),
      dataPoints: metricValue.dataPoints?.filter((dataPoint) => {
        if (!dataPoint.time) {
          return false;
        }
        const dataPointTimestamp = new Date(dataPoint.time).getTime();
        return dataPointTimestamp >= startTimestamp && dataPointTimestamp <= endTimestamp;
      }),
    })),
  };
};

export default sliceRAQIV2QueryResultByTimeRange;
