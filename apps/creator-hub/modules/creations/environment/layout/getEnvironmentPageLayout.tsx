import type { ReactNode } from 'react';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { enableEnvironments as enableEnvironmentsFlag } from '@generated/flags/collaborativeTools';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import ExperienceCustomDashboardsProviders from '@modules/experience-analytics/custom-dashboards/shell/ExperienceCustomDashboardsProviders';
import { ErrorPage } from '@modules/miscellaneous/error';
import GameProvider from '@modules/providers/game/GameProvider';
import GameLeftNavigation from '../../common/components/GameLeftNavigation';
import EnvironmentProvider from '../EnvironmentProvider';

type EnvironmentPageLayoutProps = {
  children: ReactNode;
};

function EnvironmentPageLayout({ children }: EnvironmentPageLayoutProps) {
  const { ready, value: enableEnvironments } = useFlag(enableEnvironmentsFlag);

  if (!ready) {
    return null;
  }

  if (!enableEnvironments) {
    return <ErrorPage errorCode={StatusCodes.NOT_FOUND} />;
  }

  return (
    <GameProvider>
      <EnvironmentProvider>
        <ExperienceCustomDashboardsProviders>
          <CreatorHubLayout leftNavigationContents={<GameLeftNavigation />}>
            {children}
          </CreatorHubLayout>
        </ExperienceCustomDashboardsProviders>
      </EnvironmentProvider>
    </GameProvider>
  );
}

export default function getEnvironmentPageLayout(page: ReactNode): ReactNode {
  return <EnvironmentPageLayout>{page}</EnvironmentPageLayout>;
}
