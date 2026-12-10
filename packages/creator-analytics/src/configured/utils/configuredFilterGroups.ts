import {
  RAQIV2Dimension,
  RAQIV2DimensionDisplayConfig,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import type { TranslationDescriptor } from '../../core/types/metadata';
import {
  DEFAULT_FILTER_GROUP_DESCRIPTOR,
  groupDimensionsByFilterCategory,
  type GroupedFilterCategory,
} from '../../core/utils/filterGroups';

const ALL_CONFIGURED_DIMENSIONS: ReadonlySet<string> = new Set([
  ...Object.values(RAQIV2Dimension),
  ...Object.values(RAQIV2UIPseudoDimension),
]);

const isConfiguredDimension = (value: string): value is TRAQIV2Dimension =>
  ALL_CONFIGURED_DIMENSIONS.has(value);

export const groupConfiguredDimensionsByCategory = <
  TDimId extends string = TRAQIV2Dimension,
  TKey extends TranslationDescriptor = TranslationDescriptor,
>({
  dimensions,
  mapTranslationKey,
  isLegacyNonRaqiDimension = () => false,
}: {
  dimensions: readonly TDimId[];
  mapTranslationKey: (descriptor: TranslationDescriptor) => TKey;
  isLegacyNonRaqiDimension?: (dimension: TDimId) => boolean;
}): Map<string, GroupedFilterCategory<TDimId, TKey>> => {
  const defaultGroup = mapTranslationKey(DEFAULT_FILTER_GROUP_DESCRIPTOR);

  return groupDimensionsByFilterCategory({
    dimensions,
    resolveFilterGroup: (dimension) => {
      if (isLegacyNonRaqiDimension(dimension) || !isConfiguredDimension(dimension)) {
        return defaultGroup;
      }
      const config = RAQIV2DimensionDisplayConfig[dimension];
      if (config?.filterGroup) {
        return mapTranslationKey(config.filterGroup);
      }
      return defaultGroup;
    },
  });
};
