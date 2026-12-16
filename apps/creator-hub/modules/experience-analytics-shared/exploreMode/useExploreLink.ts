import { useMemo } from 'react';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { analyticsExploreNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import buildExperienceAnalyticsUrlWithParams, {
  type AnalyticsSearchParams,
} from '@modules/charts-generic/utils/analyticsUrlBuilder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useUniverseResource } from '../hooks/useChartResourceProvider';
import useRAQIV2TranslationDependencies from '../hooks/useRAQIV2TranslationDependencies';

// The destination and copy are shared; only the configured caller needs preset resolution.
export default function useExploreLink(params: AnalyticsSearchParams | null) {
  const { translate, tPendingTranslation } = useRAQIV2TranslationDependencies();
  const { id: universeId } = useUniverseResource();
  return useMemo(() => {
    if (!params) {
      return undefined;
    }
    return {
      href: buildExperienceAnalyticsUrlWithParams(
        analyticsExploreNavigationItem,
        params,
        universeId,
      ),
      label: tPendingTranslation(
        'View in Explore',
        'Link on an analytics chart or table header that opens it in Explore mode.',
        translationKey('Action.ViewInExplore', TranslationNamespace.Analytics),
      ),
      tooltip: translate(
        translationKey('Description.ExploreModeButton', TranslationNamespace.Analytics),
      ),
    };
  }, [params, universeId, tPendingTranslation, translate]);
}
