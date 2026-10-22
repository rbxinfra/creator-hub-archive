import type { FunctionComponent } from 'react';
import { withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import TabbedPageManager from '../components/TabbedPageManager/TabbedPageManager';
import GameInstanceProviderV2 from '../providers/GameInstanceProviderV2';
import UniversePlacesProvider from '../providers/UniversePlacesProvider';

const ServerManagementPage: FunctionComponent = () => {
  return (
    <div>
      <GameInstanceProviderV2>
        <UniversePlacesProvider>
          <TabbedPageManager />
        </UniversePlacesProvider>
      </GameInstanceProviderV2>
    </div>
  );
};

export default withTranslation(ServerManagementPage, [TranslationNamespace.ServerManagement]);
