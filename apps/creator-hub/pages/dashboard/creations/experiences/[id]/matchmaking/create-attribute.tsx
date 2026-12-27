import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import MatchmakingCreateAttributesContainer from '@modules/matchmaking/container/MatchmakingCreateAttributesContainer';
import getMatchmakingPageLayout from '@modules/matchmaking/getMatchmakingPageLayout';
import MatchmakingAttributesProvider from '@modules/matchmaking/providers/MatchmakingAttributesProvider';

const CreateAttribute: NextLayoutPage = () => {
  return (
    <MatchmakingAttributesProvider>
      <MatchmakingCreateAttributesContainer />
    </MatchmakingAttributesProvider>
  );
};
CreateAttribute.getPageLayout = (page) =>
  getMatchmakingPageLayout(page, {
    title: (
      <Translate
        namespace='CreatorDashboard.CustomMatchmaking'
        translationKey='Heading.CreateAttribute'
      />
    ),
  });
CreateAttribute.loggerConfig = { rosId: RosTeams.Matchmaking };

export default CreateAttribute;
