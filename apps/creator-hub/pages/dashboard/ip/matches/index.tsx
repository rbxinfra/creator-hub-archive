import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import Authenticated from '@modules/authentication/Authenticated';
import IpAppNavigationLayout from '@modules/ip/IpAppNavigationLayout';
import UnifiedMatchesPageContent from '@modules/ip/unified-matches/UnifiedMatchesPageContent';

const UnifiedMatchesPage: NextLayoutPage = () => (
  <Authenticated>
    <UnifiedMatchesPageContent />
  </Authenticated>
);

UnifiedMatchesPage.getPageLayout = (page: ReactNode) => (
  <IpAppNavigationLayout
    defaultTitle={
      <Translate namespace='CreatorDashboard.RightsPortal' translationKey='Heading.Matches' />
    }
    requireRightsAccount>
    {page}
  </IpAppNavigationLayout>
);
UnifiedMatchesPage.loggerConfig = { rosId: RosTeams.IntellectualProperty };

export default UnifiedMatchesPage;
