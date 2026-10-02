import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';

const GameJoin: NextLayoutPage = () => null;

GameJoin.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, {
    flag: isUpdatedPublishingFlowEnabled,
    title: (
      <Translate
        namespace='CreatorDashboard.Navigation'
        translationKey='Heading.AdvancedSettings'
      />
    ),
  });
GameJoin.loggerConfig = { rosId: RosTeams.Publishing };

export default GameJoin;
