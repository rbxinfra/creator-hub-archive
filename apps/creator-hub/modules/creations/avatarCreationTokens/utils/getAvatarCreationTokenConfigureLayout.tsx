import type { ReactNode } from 'react';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import ExperienceCustomDashboardsProviders from '@modules/experience-analytics/custom-dashboards/shell/ExperienceCustomDashboardsProviders';
import LanguageManagementProvider from '@modules/localization/localization/providers/LanguageManagementProvider';
import GameProvider from '@modules/providers/game/GameProvider';
import GameLeftNavigation from '../../common/components/GameLeftNavigation';

const getAvatarCreationTokenConfigureLayout = (page: ReactNode) => {
  return (
    <GameProvider>
      <LanguageManagementProvider>
        <ExperienceCustomDashboardsProviders>
          <CreatorHubLayout leftNavigationContents={<GameLeftNavigation />}>
            {page}
          </CreatorHubLayout>
        </ExperienceCustomDashboardsProviders>
      </LanguageManagementProvider>
    </GameProvider>
  );
};

export default getAvatarCreationTokenConfigureLayout;
