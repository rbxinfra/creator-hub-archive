import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import IssuesAndAppealsPageContent from '@modules/game-appeals/pages/IssuesAndAppealsPageContent';

const IssuesAndAppealsPage: NextLayoutPage = () => <IssuesAndAppealsPageContent />;

IssuesAndAppealsPage.getPageLayout = (page: ReactNode) => getCreationsPageLayout(page);
IssuesAndAppealsPage.loggerConfig = { rosId: RosTeams.Safety };

export default IssuesAndAppealsPage;
