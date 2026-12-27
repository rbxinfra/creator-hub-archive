import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { Translate } from '@rbx/intl';
import { enableIpHolderContentApprovals } from '@generated/flags/contentLicensing';
import Authenticated from '@modules/authentication/Authenticated';
import IpAppNavigationLayout from '@modules/ip/IpAppNavigationLayout';
import IphApprovalsContainer from '@modules/ip/license-manager/approvals/IphApprovalsContainer';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import { PageNotFound } from '@modules/miscellaneous/error';

const ApprovalsPage: NextLayoutPage = () => {
  const { ready, value } = useFlag(enableIpHolderContentApprovals);
  if (!ready) {
    return <PageLoading />;
  }
  if (!value) {
    return <PageNotFound />;
  }

  return (
    <Authenticated>
      <IphApprovalsContainer />
    </Authenticated>
  );
};

ApprovalsPage.getPageLayout = (page: ReactNode) => (
  <IpAppNavigationLayout
    requireRightsAccount
    requireAgreementsManager
    defaultTitle={
      <Translate
        namespace='CreatorDashboard.AgreementsManager'
        translationKey='Heading.ContentApprovals'
        fallback='Approvals'
      />
    }>
    {page}
  </IpAppNavigationLayout>
);
ApprovalsPage.loggerConfig = { rosId: RosTeams.IntellectualProperty };

export default ApprovalsPage;
