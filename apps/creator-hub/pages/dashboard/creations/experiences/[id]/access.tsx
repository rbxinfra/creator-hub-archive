import type { FC, ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { Translate } from '@rbx/intl';
import { SnackbarProvider } from '@rbx/ui';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import Authenticated from '@modules/authentication/Authenticated';
/*
 * NOTE(lucaswang 02-15-2023): Part of the task https://roblox.atlassian.net/browse/DSA-900
 * which introduces a new eslint rule to disallow importing private components from other modules.
 * Should refactor to export private component in the corresponding module's index.ts.
 */
import ExperienceAccessContainer from '@modules/creations/access/containers/ExperienceAccessContainer';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import MarketplacePublishingRequirementsContextProvider from '@modules/marketplacePublishingRequirements/MarketplacePublishingRequirementsProvider';

const Access: NextLayoutPage = () => {
  return (
    <Authenticated>
      <MarketplacePublishingRequirementsContextProvider>
        <SnackbarProvider>
          <ExperienceAccessContainer />
        </SnackbarProvider>
      </MarketplacePublishingRequirementsContextProvider>
    </Authenticated>
  );
};

const AccessPageLayout: FC<{ page: ReactNode }> = ({ page }) => {
  const { ready, value: isUpdatedPublishingFlowEnabledValue } = useFlag(
    isUpdatedPublishingFlowEnabled,
  );

  return getCreationsPageLayout(page, {
    title: (
      <Translate
        namespace='CreatorDashboard.Navigation'
        translationKey={
          ready && isUpdatedPublishingFlowEnabledValue
            ? 'Heading.AdvancedSettings'
            : 'Heading.Access'
        }
      />
    ),
  });
};

Access.getPageLayout = (page: ReactNode) => <AccessPageLayout page={page} />;
Access.loggerConfig = { rosId: RosTeams.CollaborativeTools };

export default Access;
