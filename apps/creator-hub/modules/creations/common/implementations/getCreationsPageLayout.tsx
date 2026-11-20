import type { ParsedUrlQuery } from 'node:querystring';
import { useMemo, type FC, type ReactNode } from 'react';
import { useFlag } from '@rbx/flags';
import type { TFlag } from '@rbx/flags';
import Authenticated from '@modules/authentication/Authenticated';
import ExperienceCustomDashboardsProviders from '@modules/experience-analytics/custom-dashboards/shell/ExperienceCustomDashboardsProviders';
import ExperienceGuidelinesProvider from '@modules/experience-guidelines/providers/ExperienceGuidelinesProvider';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import GameProvider from '@modules/providers/game/GameProvider';
import ExperienceCreatorHubLayout from '../components/ExperienceCreatorHubLayout';
import GameLeftNavigation from '../components/GameLeftNavigation';
import { CreationsCustomSettingsProvider } from './creationsCustomSettings';

export type TCreationsPageLayoutOptions = {
  flag?: TFlag<boolean>;
  title?: ReactNode;
  beta?: boolean;
  omitPageTitle?: boolean;
  noBreadCrumbs?: boolean;
  secondaryRail?: ReactNode;
};

export type TGetCreationsPageLayoutContext = TCreationsPageLayoutOptions & {
  query?: ParsedUrlQuery;
};

type TCreationsPageLayoutContext = Omit<TGetCreationsPageLayoutContext, 'flag'>;

type CreationsPageLayoutProps = {
  context: TCreationsPageLayoutContext;
  flag?: TFlag<boolean>;
  page: ReactNode;
};

type TResolvedFlag = {
  flag?: TFlag<boolean>;
  isEnabled: boolean;
};

const unflaggedPage: TFlag<TResolvedFlag> = async () => ({ isEnabled: true });

const StaticFeatureFlaggedCreationsPageLayout: FC<CreationsPageLayoutProps> = ({
  context,
  flag,
  page,
}) => {
  const resolvedFlag = useMemo<TFlag<TResolvedFlag>>(() => {
    if (!flag) {
      return unflaggedPage;
    }

    return async () => ({ flag, isEnabled: await flag() });
  }, [flag]);
  const flagResult = useFlag(resolvedFlag);
  const isCurrentFlagResolved =
    flag !== undefined && flagResult.ready && flagResult.value.flag === flag;
  const shouldShowPageChrome =
    flag === undefined || (isCurrentFlagResolved && flagResult.value.isEnabled);

  let pageContent: ReactNode;
  if (flag === undefined || (isCurrentFlagResolved && flagResult.value.isEnabled)) {
    pageContent = page;
  } else if (!isCurrentFlagResolved) {
    pageContent = <PageLoading />;
  } else {
    pageContent = <PageNotFound />;
  }

  return (
    <ExperienceCreatorHubLayout
      {...context}
      secondaryRail={shouldShowPageChrome ? context.secondaryRail : undefined}
      title={shouldShowPageChrome ? context.title : undefined}
      beta={shouldShowPageChrome ? context.beta : false}
      noBreadCrumbs={!shouldShowPageChrome || context.noBreadCrumbs}
      leftNavigationContents={<GameLeftNavigation />}
      secondarySize='experience'>
      {pageContent}
    </ExperienceCreatorHubLayout>
  );
};

const CreationsPageLayout: FC<CreationsPageLayoutProps> = ({ context, flag, page }) => (
  <CreationsCustomSettingsProvider>
    <Authenticated>
      <ExperienceGuidelinesProvider>
        <GameProvider>
          {/* (@dbrunais, 05-27-2025) The CreatorHub Layout should be above the providers.
          But to support both versions during the A/B test it needs to remain here for the left navigation.
          Being here will cause the app layout to fully rerender when navigating to and from a creations page */}
          <ExperienceCustomDashboardsProviders>
            <StaticFeatureFlaggedCreationsPageLayout context={context} flag={flag} page={page} />
          </ExperienceCustomDashboardsProviders>
        </GameProvider>
      </ExperienceGuidelinesProvider>
    </Authenticated>
  </CreationsCustomSettingsProvider>
);

export default function getCreationsPageLayout(
  page: ReactNode,
  // (@dbrunais, 05-27-2025) Remove query once all creations pages are migrated. Doing this so we don't have to migrate all pages in one PR.
  context: TGetCreationsPageLayoutContext = {},
) {
  const { flag, ...layoutContext } = context;

  return <CreationsPageLayout context={layoutContext} flag={flag} page={page} />;
}
