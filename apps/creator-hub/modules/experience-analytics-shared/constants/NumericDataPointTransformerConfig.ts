import {
  CORE_NUMERIC_DATA_POINT_TRANSFORMERS,
  NumericDataPointTransformerType,
} from '@rbx/creator-analytics/core';
import type {
  TimeSeriesDataPoint,
  Timestamp,
  Value,
} from '@modules/charts-generic/charts/types/TimeSeriesTypes';

export { NumericDataPointTransformerType };

const toTimestamp = (value: number): Timestamp =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- branding a raw number into the Timestamp nominal type
  value as Timestamp;

const toValue = (value: number): Value =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- branding a raw number into the Value nominal type
  value as Value;

type TDataPointTransformer = (
  index: number,
  dataPoints: TimeSeriesDataPoint[],
) => TimeSeriesDataPoint;

const wrapCoreTransformer =
  (type: NumericDataPointTransformerType): TDataPointTransformer =>
  (index, dataPoints) => {
    const [timestamp, nextValue, status] = CORE_NUMERIC_DATA_POINT_TRANSFORMERS[type](
      index,
      dataPoints,
    );
    return [toTimestamp(timestamp), nextValue === null ? null : toValue(nextValue), status];
  };

const NumericDataPointTransformerConfig: Record<
  NumericDataPointTransformerType,
  TDataPointTransformer
> = {
  [NumericDataPointTransformerType.PercentageOfFirstPoint]: wrapCoreTransformer(
    NumericDataPointTransformerType.PercentageOfFirstPoint,
  ),
  [NumericDataPointTransformerType.ScaleBackBy100]: wrapCoreTransformer(
    NumericDataPointTransformerType.ScaleBackBy100,
  ),
  [NumericDataPointTransformerType.ScaleBackBy60]: wrapCoreTransformer(
    NumericDataPointTransformerType.ScaleBackBy60,
  ),
  [NumericDataPointTransformerType.ScaleBackBy3600]: wrapCoreTransformer(
    NumericDataPointTransformerType.ScaleBackBy3600,
  ),
  [NumericDataPointTransformerType.ScaleBackBy1000]: wrapCoreTransformer(
    NumericDataPointTransformerType.ScaleBackBy1000,
  ),
  [NumericDataPointTransformerType.ScaleBackBy1000000000]: wrapCoreTransformer(
    NumericDataPointTransformerType.ScaleBackBy1000000000,
  ),
};

export default NumericDataPointTransformerConfig;
