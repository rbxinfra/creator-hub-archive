import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import IpAppNavigationLayout from '@modules/ip/IpAppNavigationLayout';
import LicenseRequestsPageContent, {
  LicenseRequestsPageTitle,
} from '@modules/ip/license-manager/agreements/LicenseRequestsPageContent';

const LicenseRequestsPage: NextLayoutPage = () => (
  <Authenticated>
    <LicenseRequestsPageContent />
  </Authenticated>
);

LicenseRequestsPage.getPageLayout = (page: ReactNode) => (
  <IpAppNavigationLayout
    defaultTitle={<LicenseRequestsPageTitle />}
    requireRightsAccount
    requireAgreementsManager>
    {page}
  </IpAppNavigationLayout>
);
LicenseRequestsPage.loggerConfig = { rosId: RosTeams.IntellectualProperty };

export default LicenseRequestsPage;
