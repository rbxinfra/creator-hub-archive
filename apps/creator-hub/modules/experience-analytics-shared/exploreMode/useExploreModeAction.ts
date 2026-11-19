'use memo';

import { useMemo } from 'react';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { TimeSeriesAnnotation } from '@modules/charts-generic/charts/types/Annotations';
import { analyticsExploreNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import buildExperienceAnalyticsUrlWithParams from '@modules/charts-generic/utils/analyticsUrlBuilder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useUniverseResource } from '../hooks/useChartResourceProvider';
import useRAQIV2TranslationDependencies from '../hooks/useRAQIV2TranslationDependencies';
import type ExploreNavigationTarget from './ExploreNavigationTarget';
import useExploreModeUrlParams from './useExploreModeUrlParams';

// Resolves the Explore CTA target for a chart. Callers render this as a single
// native link-styled control (a `kind: 'link'` header action -> `<a>`); they
// must NOT wrap a `<button>` in a `Link`. Nesting `<button>` inside `<a>` is
// invalid markup that Chromium mishandles during history navigation, which
// broke the browser Back button after entering Explore (Firefox tolerated it).
const useExploreModeAction = (
  target: ExploreNavigationTarget | null,
  visibleTimeSeriesAnnotations?: readonly TimeSeriesAnnotation[],
) => {
  const { translate, tPendingTranslation } = useRAQIV2TranslationDependencies();
  const params = useExploreModeUrlParams(target, visibleTimeSeriesAnnotations);
  const { id: universeId } = useUniverseResource();

  const href = useMemo(() => {
    return params
      ? buildExperienceAnalyticsUrlWithParams(analyticsExploreNavigationItem, params, universeId)
      : null;
  }, [params, universeId]);

  const { label, tooltip } = useMemo(
    () => ({
      label: tPendingTranslation(
        'View in Explore',
        'Link on an analytics chart or table header that opens it in Explore mode.',
        translationKey('Action.ViewInExplore', TranslationNamespace.Analytics),
      ),
      tooltip: translate(
        translationKey('Description.ExploreModeButton', TranslationNamespace.Analytics),
      ),
    }),
    [translate, tPendingTranslation],
  );

  return useMemo(() => {
    return href
      ? {
          label,
          tooltip,
          href,
        }
      : undefined;
  }, [href, label, tooltip]);
};
export default useExploreModeAction;
