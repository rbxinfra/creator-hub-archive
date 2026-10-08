import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import IssuesAndAppealsBreadcrumbs from '@modules/game-appeals/components/IssuesAndAppealsBreadcrumbs';
import ViolationPageContent from '@modules/game-appeals/pages/ViolationPageContent';

const ViolationPage: NextLayoutPage = () => (
  <Authenticated>
    <ViolationPageContent />
  </Authenticated>
);

ViolationPage.getPageLayout = (page: ReactNode) => (
  <CreatorHubLayout noBreadCrumbs title={<IssuesAndAppealsBreadcrumbs />}>
    {page}
  </CreatorHubLayout>
);
ViolationPage.loggerConfig = { rosId: RosTeams.Safety };

export default ViolationPage;
