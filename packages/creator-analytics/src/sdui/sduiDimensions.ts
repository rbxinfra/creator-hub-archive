import type { AnalyticsQueryGatewayAPIBreakdownValue } from '../core/client/gatewayClient';
import type { DimensionMetadata } from '../core/types/metadata';
import { createDimensionFilterLabel } from '../core/utils/dimensionFilterLabel';
import type { CoreRendererDependencies } from '../core/utils/dimensionRenderer';
import {
  getSelectableDimensionPresetValues,
  getUnsupportedDimensionFilterValues,
} from '../core/utils/dimensionValues';

export const isSduiRankedDimension = (meta: DimensionMetadata | undefined) =>
  meta?.pseudoDimensionConfig?.type === 'TopNBreakdown';

/** Only narrow interactive choices: never replace an authored ranked request with an unranked one. */
export const getSduiPickerDimensions = (
  ids: readonly string[],
  dimensions: Readonly<Record<string, DimensionMetadata>>,
): DimensionMetadata[] =>
  ids.flatMap((id) => {
    const meta = dimensions[id];
    return meta && !isSduiRankedDimension(meta) ? [meta] : [];
  });

/** Both SDUI selectors use the same labels and explicit denials, including on backend-only IDs. */
export const getSduiFilterOptions = (
  dimension: DimensionMetadata,
  deps: CoreRendererDependencies,
  dynamicValues?: readonly AnalyticsQueryGatewayAPIBreakdownValue[],
): Map<string, string> => {
  const formatLabel = createDimensionFilterLabel(dimension, deps);
  const options = new Map<string, string>();
  for (const { value } of getSelectableDimensionPresetValues(dimension)) {
    options.set(value, formatLabel(value));
  }
  for (const { value, displayValue } of dynamicValues ?? []) {
    if (value) {
      options.set(value, formatLabel(value, displayValue));
    }
  }
  for (const denied of getUnsupportedDimensionFilterValues(dimension)) {
    options.delete(denied);
  }
  return options;
};
