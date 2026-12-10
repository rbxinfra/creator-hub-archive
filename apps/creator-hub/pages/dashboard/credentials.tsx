import type { NextLayoutPage } from 'next';
import type { NextRouter } from 'next/router';
import { Translate } from '@rbx/intl';
import Authenticated from '@modules/authentication/Authenticated';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import { getPrefillLoginArgs } from '@modules/open-cloud/api-keys/utils/prefillHandoff';
import CredentialsContainer from '@modules/open-cloud/app-credentials/containers/CredentialsContainer';
import CredentialsTabsStates from '@modules/open-cloud/app-credentials/enums/CredentialsTabsStates';
import useCredentialsTab from '@modules/open-cloud/app-credentials/hooks/useCredentialsTab';
import { OAuthMetadataProvider } from '@modules/open-cloud/oauth2/OAuthMetadataContext';

const Credentials: NextLayoutPage = () => {
  return (
    <Authenticated getLoginArgs={getPrefillLoginArgs}>
      <OAuthMetadataProvider>
        <CredentialsContainer />
      </OAuthMetadataProvider>
    </Authenticated>
  );
};

const CredentialsPageTitle = ({ query }: { query: NextRouter['query'] }) => {
  const activeTab = useCredentialsTab(query);
  const pageTitle =
    activeTab === CredentialsTabsStates.OAuthTab ? 'Heading.OAuth2' : 'Heading.ApiExtensions';

  return <Translate namespace='CreatorDashboard.Navigation' translationKey={pageTitle} />;
};

Credentials.getPageLayout = (page, { query }) => {
  return (
    <CreatorHubLayout noBreadCrumbs title={<CredentialsPageTitle query={query} />}>
      {page}
    </CreatorHubLayout>
  );
};
Credentials.loggerConfig = { rosId: RosTeams.CreatorIdentity };

export default Credentials;
