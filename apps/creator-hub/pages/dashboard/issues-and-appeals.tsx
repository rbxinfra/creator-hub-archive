import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import IssuesAndAppealsBreadcrumbs from '@modules/game-appeals/components/IssuesAndAppealsBreadcrumbs';
import IssuesAndAppealsPageContent from '@modules/game-appeals/pages/IssuesAndAppealsPageContent';

const IssuesAndAppealsPage: NextLayoutPage = () => (
  <Authenticated>
    <IssuesAndAppealsPageContent />
  </Authenticated>
);

IssuesAndAppealsPage.getPageLayout = (page: ReactNode) => (
  <CreatorHubLayout noBreadCrumbs title={<IssuesAndAppealsBreadcrumbs requiresCommunity />}>
    {page}
  </CreatorHubLayout>
);
IssuesAndAppealsPage.loggerConfig = { rosId: RosTeams.Safety };

export default IssuesAndAppealsPage;
