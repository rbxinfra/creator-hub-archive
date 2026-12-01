import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import CreateAssetContainer from '@modules/asset-creation/components/CreateAssetContainer';
import Authenticated from '@modules/authentication/Authenticated';
import VerificationMetadataProvider from '@modules/creations/verification/hooks/VerificationMetadataProvider';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import ToolboxServiceApiRoot from '@modules/toolboxService/ToolboxServiceApiProvider';

const getCreationsPageLayout = (page: ReactNode) => (
  <CreatorHubLayout
    omitPageTitle
    title={
      <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.Creations' />
    }>
    {page}
  </CreatorHubLayout>
);

const Create: NextLayoutPage = () => (
  <Authenticated>
    <ToolboxServiceApiRoot>
      <VerificationMetadataProvider>
        <CreateAssetContainer />
      </VerificationMetadataProvider>
    </ToolboxServiceApiRoot>
  </Authenticated>
);

Create.getPageLayout = getCreationsPageLayout;
Create.loggerConfig = { rosId: RosTeams.Publishing, priority: 'P1' };

export default Create;
