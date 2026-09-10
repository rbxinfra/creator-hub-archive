import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import getStaticFeatureFlaggedCreationsPageLayout from '@modules/creations/common/implementations/getStaticFeatureFlaggedCreationsPageLayout';

const GameDetails: NextLayoutPage = () => null;

GameDetails.getPageLayout = (page: ReactNode) =>
  getStaticFeatureFlaggedCreationsPageLayout(page, {
    flag: isUpdatedPublishingFlowEnabled,
    title: (
      <Translate namespace='CreatorDashboard.Publishing' translationKey='Heading.GameDetails' />
    ),
  });
GameDetails.loggerConfig = { rosId: RosTeams.Publishing };

export default GameDetails;
