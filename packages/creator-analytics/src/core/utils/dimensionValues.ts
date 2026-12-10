import type { DimensionMetadata, DimensionValueMetadata } from '../types/metadata';

/** All declared presets, including values that can be shown but not selected for filters. */
export const getDimensionPresetValues = (
  metadata: Pick<DimensionMetadata, 'values'>,
): readonly DimensionValueMetadata[] => metadata.values?.filter((entry) => !entry.dataOnly) ?? [];

/** Presets to offer before any backend values are observed. */
export const getSelectableDimensionPresetValues = (
  metadata: Pick<DimensionMetadata, 'values'>,
): readonly DimensionValueMetadata[] =>
  getDimensionPresetValues(metadata).filter((entry) => entry.filterSupported);

/** Unknown backend values remain filterable unless explicitly denied. */
export const getUnsupportedDimensionFilterValues = (
  metadata: Pick<DimensionMetadata, 'values'>,
): ReadonlySet<string> =>
  new Set(metadata.values?.filter((entry) => !entry.filterSupported).map((entry) => entry.value));
