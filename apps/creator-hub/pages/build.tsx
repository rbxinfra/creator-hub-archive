import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import BuildContainer from '@modules/landing/buildLanding/components/BuildContainer';

const getBuildPageLayout = (page: ReactNode) => (
  <CreatorHubLayout
    title={<Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.Program' />}
    noBreadCrumbs>
    {page}
  </CreatorHubLayout>
);
const title = 'Build on Roblox and reach millions';
const description =
  'We’ve created two new programs to back ambitious creators building the next generation of novel games to invite more 18+ players to Roblox. Join and we’re ready to help you build, launch, and scale.';

const BuildPage: NextLayoutPage = () => <BuildContainer />;

BuildPage.getPageLayout = getBuildPageLayout;
BuildPage.loggerConfig = { rosId: RosTeams.CreatorHubPlatform };
BuildPage.pageMetadata = {
  title,
  description,
};

export default BuildPage;
