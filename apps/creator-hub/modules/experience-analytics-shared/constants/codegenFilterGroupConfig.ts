import { groupConfiguredDimensionsByCategory } from '@rbx/creator-analytics/configured';
import type { TranslationKey } from '@modules/analytics-translations/types';
import { NonRAQIUIDimension } from '../layout/ExperienceAnalyticsPageControlBar/filterUtils';
import { descriptorToTranslationKey } from '../utils/descriptorToTranslationKey';
import type { TSupportedFilterBarDimensions } from './FilterDimensionConfig';

export const codegenGroupDimensionsByCategoryInOrder = (
  dimensions: readonly TSupportedFilterBarDimensions[],
): Map<string, { groupKey: TranslationKey; dimensions: TSupportedFilterBarDimensions[] }> =>
  groupConfiguredDimensionsByCategory({
    dimensions,
    mapTranslationKey: descriptorToTranslationKey,
    isLegacyNonRaqiDimension: (dimension) =>
      dimension === NonRAQIUIDimension.Version || dimension === NonRAQIUIDimension.Text,
  });
