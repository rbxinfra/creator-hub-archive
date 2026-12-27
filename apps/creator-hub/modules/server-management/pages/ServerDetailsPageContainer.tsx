import type { FunctionComponent } from 'react';
import { withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ServerDetailsPage from '../components/ServerDetailsPage/ServerDetailsPage';
import GameInstanceProviderV2 from '../providers/GameInstanceProviderV2';
import UniversePlacesProvider from '../providers/UniversePlacesProvider';

const ServerDetailsPageContainer: FunctionComponent = () => {
  return (
    <GameInstanceProviderV2>
      <UniversePlacesProvider>
        <ServerDetailsPage />
      </UniversePlacesProvider>
    </GameInstanceProviderV2>
  );
};

export default withTranslation(ServerDetailsPageContainer, [
  TranslationNamespace.Creations, // For server logs stack traces to open in studio
  TranslationNamespace.ServerManagement,
]);
