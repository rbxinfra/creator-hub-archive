import type { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import {
  RAQIV2DimensionDisplayConfig,
  RAQIV2DimensionValueType,
} from '@rbx/creator-hub-analytics-config';

/**
 * The values a segmentation dimension can have, such as `Male`, `Female` and `Unknown` for
 * gender, so the results can say a segment has no data instead of leaving it out. `Unknown` is
 * kept. A value the config marks as no longer supported, like the age groups that were split into
 * finer ones, is left out, as the filter editor does, since it would always read N/A next to the
 * groups that replaced it. It still gets a row if the results have data for it. A dimension that
 * isn't an enum has no fixed list of values, so it has none.
 */
export const getSegmentDimensionValues = (dimension: RAQIV2Dimension): string[] => {
  const config = RAQIV2DimensionDisplayConfig[dimension];
  if (config.valueType !== RAQIV2DimensionValueType.Enum) {
    return [];
  }
  const unsupportedValues = new Set(
    Object.entries('filterSupported' in config ? (config.filterSupported ?? {}) : {})
      .filter(([, isSupported]) => isSupported === false)
      .map(([value]) => value),
  );
  return Object.values<string>(config.dimensionValues).filter(
    (value) => !unsupportedValues.has(value),
  );
};
