import type { TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { TranslationDescriptor } from '../../core/types/metadata';
import {
  buildCoreDimensionRenderer,
  type BuildCoreDimensionRendererOptions,
  type CoreDimensionRenderer,
} from '../../core/utils/dimensionRenderer';
import { resolveDimensionMetadata } from '../resolvers/resolveDimensionMetadata';

export const createConfiguredDimensionRendererGetter = <
  TText extends string = string,
  TKey = TranslationDescriptor,
>(
  options: BuildCoreDimensionRendererOptions<TText, TKey>,
): ((dimension: TRAQIV2Dimension) => CoreDimensionRenderer<TText, TKey>) => {
  const cache = new Map<TRAQIV2Dimension, CoreDimensionRenderer<TText, TKey>>();

  return (dimension: TRAQIV2Dimension) => {
    const existing = cache.get(dimension);
    if (existing) {
      return existing;
    }
    const meta = resolveDimensionMetadata(dimension);
    const renderer = buildCoreDimensionRenderer(meta, options);
    cache.set(dimension, renderer);
    return renderer;
  };
};
