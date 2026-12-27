'use memo';

import type { TimeSeriesAnnotation } from '@modules/charts-generic/charts/types/Annotations';
import type ExploreNavigationTarget from './ExploreNavigationTarget';
import useExploreLink from './useExploreLink';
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
  const params = useExploreModeUrlParams(target, visibleTimeSeriesAnnotations);
  return useExploreLink(params);
};
export default useExploreModeAction;
