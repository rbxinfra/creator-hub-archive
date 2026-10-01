import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import { SnackbarProvider } from '@rbx/ui';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import Authenticated from '@modules/authentication/Authenticated';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import GameDetailsPageContainer from '@modules/creations/gameDetails/components/GameDetailsPageContainer';

const GameDetails: NextLayoutPage = () => (
  <Authenticated>
    <SnackbarProvider>
      <GameDetailsPageContainer />
    </SnackbarProvider>
  </Authenticated>
);

GameDetails.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, {
    flag: isUpdatedPublishingFlowEnabled,
    title: (
      <Translate namespace='CreatorDashboard.Publishing' translationKey='Heading.GameDetails' />
    ),
  });
GameDetails.loggerConfig = { rosId: RosTeams.Publishing };

export default GameDetails;
