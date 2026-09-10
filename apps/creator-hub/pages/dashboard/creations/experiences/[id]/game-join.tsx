import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import getStaticFeatureFlaggedCreationsPageLayout from '@modules/creations/common/implementations/getStaticFeatureFlaggedCreationsPageLayout';

const GameJoin: NextLayoutPage = () => null;

GameJoin.getPageLayout = (page: ReactNode) =>
  getStaticFeatureFlaggedCreationsPageLayout(page, {
    flag: isUpdatedPublishingFlowEnabled,
    title: (
      <Translate namespace='CreatorDocumentation.Navigation' translationKey='Title.GameJoin' />
    ),
  });
GameJoin.loggerConfig = { rosId: RosTeams.Publishing };

export default GameJoin;
