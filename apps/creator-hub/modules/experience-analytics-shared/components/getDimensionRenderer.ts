import {
  createConfiguredDimensionRendererGetter,
  type TRAQIV2Dimension,
} from '@rbx/creator-analytics/configured';
import { brandUntranslatableText } from '@modules/analytics-translations/wrapperFunctions';
import { creatorHubAnalyticsLinks } from '../constants/creatorHubAnalyticsLinks';
import type RAQIV2DimensionRenderer from '../types/RAQIV2DimensionRenderer';
import { descriptorToTranslationKey } from '../utils/descriptorToTranslationKey';

const getDimensionRenderer: (dimension: TRAQIV2Dimension) => RAQIV2DimensionRenderer =
  createConfiguredDimensionRendererGetter({
    ...creatorHubAnalyticsLinks,
    mapKey: descriptorToTranslationKey,
    formatRawText: brandUntranslatableText,
  });

export default getDimensionRenderer;
