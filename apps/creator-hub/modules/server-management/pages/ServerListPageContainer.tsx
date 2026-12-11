import type { FunctionComponent } from 'react';
import { withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ServerListPage from '../components/ServerListPage/ServerListPage';
import GameInstanceProviderV2 from '../providers/GameInstanceProviderV2';
import UniversePlacesProvider from '../providers/UniversePlacesProvider';

const ServerListPageContainer: FunctionComponent = () => {
  return (
    <GameInstanceProviderV2>
      <UniversePlacesProvider>
        <ServerListPage />
      </UniversePlacesProvider>
    </GameInstanceProviderV2>
  );
};

export default withTranslation(ServerListPageContainer, [
  TranslationNamespace.Controls,
  TranslationNamespace.ServerManagement,
  TranslationNamespace.ShareLinksManagement,
  TranslationNamespace.Table,
]);
