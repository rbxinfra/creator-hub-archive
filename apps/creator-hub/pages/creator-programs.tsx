import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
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

const title = 'Roblox Incubator & Jumpstart Programs | Roblox Creator Hub';
const description =
  'Apply to Roblox Incubator or Jumpstart for hands-on Roblox support, early access to new tools, and launch promotion for novel games built for 18+ players.';
const canonicalUrl = `${getProductionCreatorHubUrl(process.env.buildTarget)}/creator-programs`;

const BuildPage: NextLayoutPage = () => <BuildContainer />;

BuildPage.getPageLayout = getBuildPageLayout;
BuildPage.loggerConfig = { rosId: RosTeams.CreatorHubPlatform };
BuildPage.pageMetadata = {
  title,
  description,
  canonical: canonicalUrl,
  ogUrl: canonicalUrl,
};

export default BuildPage;
