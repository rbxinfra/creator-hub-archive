import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import { isUpdatedSettingsNavigationEnabled } from '@generated/flags/creatorPlatform';
import getStaticFeatureFlaggedCreationsPageLayout from '@modules/creations/common/implementations/getStaticFeatureFlaggedCreationsPageLayout';

const GameJoin: NextLayoutPage = () => null;

GameJoin.getPageLayout = (page: ReactNode) =>
  getStaticFeatureFlaggedCreationsPageLayout(page, {
    flag: isUpdatedSettingsNavigationEnabled,
    title: (
      <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.GameAccess' />
    ),
  });
GameJoin.loggerConfig = { rosId: RosTeams.Publishing };

export default GameJoin;
