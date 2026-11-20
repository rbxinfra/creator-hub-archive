import type { FC } from 'react';
import { useCallback, useState } from 'react';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { usePlaceNameQuery } from '../../hooks/usePlaceNameQuery';
import { useStartPlaceOverrideQuery } from '../../hooks/useStartPlaceOverride';
import PlayerRoutingEmptyState from './PlayerRoutingEmptyState';
import StartPlaceForm from './StartPlaceForm';
import StartPlaceRuleCard from './StartPlaceRuleCard';

export type PlayerRoutingProps = {
  universeId: number;
  rootPlaceId: number;
  experienceName: string;
};

const PlayerRouting: FC<PlayerRoutingProps> = ({ universeId, rootPlaceId, experienceName }) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const {
    data: startPlaceOverride,
    isLoading: isLoadingStartPlaceOverride,
    error: startPlaceOverrideError,
    refetch: refetchStartPlaceOverride,
  } = useStartPlaceOverrideQuery(universeId);
  const { data: placeName } = usePlaceNameQuery(rootPlaceId);
  const [isEditing, setIsEditing] = useState(false);

  const startEditing = useCallback(() => setIsEditing(true), []);
  const stopEditing = useCallback(() => setIsEditing(false), []);
  const handleReload = useCallback(async () => {
    await refetchStartPlaceOverride();
  }, [refetchStartPlaceOverride]);

  if (isLoadingStartPlaceOverride) {
    return (
      <div className='flex justify-center padding-y-xxlarge'>
        <ProgressCircle
          variant='Indeterminate'
          ariaLabel={translate(translationKey('Label.Loading', TranslationNamespace.Creations))}
        />
      </div>
    );
  }

  // If the refresh after a change fails, keep showing what was already loaded.
  if (startPlaceOverrideError && !startPlaceOverride) {
    return (
      <FailureView
        title={translate(translationKey('Heading.FailedToLoadPage', TranslationNamespace.Error))}
        message={translate(translationKey('Message.FailedToLoadPage', TranslationNamespace.Error))}
        buttonText={translate(
          translationKey('Action.FailedToLoadPage', TranslationNamespace.Error),
        )}
        onReload={handleReload}
      />
    );
  }

  // The place name only fills in copy, so use the experience name until it loads or if it fails.
  const rootPlaceName = placeName || experienceName;
  const dataStoreLocation = startPlaceOverride?.dataStoreLocation;

  if (isEditing) {
    return (
      <StartPlaceForm
        universeId={universeId}
        rootPlaceName={rootPlaceName}
        dataStoreLocation={dataStoreLocation}
        onDone={stopEditing}
      />
    );
  }

  if (!dataStoreLocation) {
    return <PlayerRoutingEmptyState rootPlaceName={rootPlaceName} onSetUp={startEditing} />;
  }

  return (
    <StartPlaceRuleCard
      universeId={universeId}
      rootPlaceName={rootPlaceName}
      dataStoreLocation={dataStoreLocation}
      // The backend treats settings saved before the on/off switch existed as on.
      enabled={startPlaceOverride?.enabled ?? true}
      onEdit={startEditing}
    />
  );
};

export default PlayerRouting;
