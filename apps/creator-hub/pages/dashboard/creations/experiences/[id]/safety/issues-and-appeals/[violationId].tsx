import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ViolationPageContent from '@modules/game-appeals/pages/ViolationPageContent';

const ViolationPage: NextLayoutPage = () => <ViolationPageContent />;

ViolationPage.getPageLayout = (page: ReactNode) => getCreationsPageLayout(page);
ViolationPage.loggerConfig = { rosId: RosTeams.Safety };

export default ViolationPage;
