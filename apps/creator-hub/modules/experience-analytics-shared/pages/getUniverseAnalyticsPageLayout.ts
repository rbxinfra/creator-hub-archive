import type { ReactNode } from 'react';
import type { AnalyticsNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import type { TGetCreationsPageLayoutContext } from '@modules/creations/common/implementations/getCreationsPageLayout';
import getUniverseAnalyticsShellLayout from './getUniverseAnalyticsShellLayout';
import getUniverseAnalyticsTabLayout from './getUniverseAnalyticsTabLayout';

export type AnalyticsPageLayoutContext =
  | {
      navigationItem: AnalyticsNavigationItem;
      omitPageTitle?: boolean;
      titleOverride?: ReactNode;
      secondaryRail?: ReactNode;
    }
  | { noNavigationItem: true; context?: TGetCreationsPageLayoutContext };

export default function getUniverseAnalyticsPageLayout(
  page: NonNullable<ReactNode>,
  layoutContext: AnalyticsPageLayoutContext,
) {
  let context: TGetCreationsPageLayoutContext | undefined;
  if ('navigationItem' in layoutContext) {
    const { navigationItem, omitPageTitle, titleOverride, secondaryRail } = layoutContext;
    context = {
      secondaryRail,
      title: titleOverride ?? (navigationItem.titleOverrideForIAM2 ?? navigationItem.title).key,
      ...(omitPageTitle ? { omitPageTitle: true } : {}),
    };
  } else if ('noNavigationItem' in layoutContext) {
    context = layoutContext.context;
  }
  return getUniverseAnalyticsShellLayout(getUniverseAnalyticsTabLayout(page), context);
}
