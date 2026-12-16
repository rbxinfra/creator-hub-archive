import type { ReactNode } from 'react';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import OrganizationProvider from '@modules/group/providers/OrganizationProvider';
import MarketplaceFiatServiceRoot from '@modules/marketplaceFiatService/MarketplaceFiatServiceProvider';
import ToolboxServiceApiRoot from '@modules/toolboxService/ToolboxServiceApiProvider';
import DeveloperItemLeftNavigation from './DeveloperItemLeftNavigation/DeveloperItemLeftNavigation';
import { DeveloperItemProvider } from './DeveloperItemProvider';
import { DeveloperItemPublishAttributionProvider } from './DeveloperItemPublishAttributionProvider';
import DeveloperItemTextDocumentGate from './DeveloperItemTextDocumentGate';
import DeveloperItemVoiceAssetGate from './DeveloperItemVoiceAssetGate';

export default function getDeveloperItemPageLayout(
  page: ReactNode,
  { title }: { title: string | ReactNode },
) {
  return (
    <ToolboxServiceApiRoot>
      <MarketplaceFiatServiceRoot>
        <DeveloperItemProvider>
          <DeveloperItemPublishAttributionProvider>
            <OrganizationProvider>
              <DeveloperItemTextDocumentGate>
                <DeveloperItemVoiceAssetGate>
                  <CreatorHubLayout
                    title={title}
                    leftNavigationContents={<DeveloperItemLeftNavigation />}>
                    {page}
                  </CreatorHubLayout>
                </DeveloperItemVoiceAssetGate>
              </DeveloperItemTextDocumentGate>
            </OrganizationProvider>
          </DeveloperItemPublishAttributionProvider>
        </DeveloperItemProvider>
      </MarketplaceFiatServiceRoot>
    </ToolboxServiceApiRoot>
  );
}
