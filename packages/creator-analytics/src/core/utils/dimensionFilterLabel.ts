import type { DimensionMetadata } from '../types/metadata';
import { buildCoreDimensionRenderer, type CoreRendererDependencies } from './dimensionRenderer';

/** Match breakdown rendering for special values; prefer a known enum translation to backend text. */
export const createDimensionFilterLabel = (
  dimension: DimensionMetadata,
  deps: CoreRendererDependencies,
) => {
  const renderer = buildCoreDimensionRenderer(dimension, {
    mapKey: (descriptor) => descriptor,
    formatRawText: (raw) => raw,
  });
  const labels = new Map(dimension.values?.map(({ value, label }) => [value, label]));
  return (value: string, displayValue?: string): string => {
    const label = labels.get(value);
    if (label && !dimension.customRendererKind && !dimension.specialRenderer) {
      return deps.translate(label);
    }
    return renderer.getBreakdownValueName({ value, displayValue }, deps);
  };
};
