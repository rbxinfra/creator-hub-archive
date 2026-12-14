import type { FC, ReactElement } from 'react';
import { useCallback, useState } from 'react';
import { ErrorBoundary, type FallbackRender } from '@sentry/nextjs';
import { useFlag } from '@rbx/flags';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { enablePlayerRoutingNewPlayerPlace } from '@generated/flags/matchmaking';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { usePlaceNameQuery } from '../../hooks/usePlaceNameQuery';
import { useStartPlaceOverrideQuery } from '../../hooks/useStartPlaceOverride';
import { PlayerRoutingAnalyticsFailure } from './PlayerRoutingAnalyticsFallback';
import PlayerRoutingEmptyState from './PlayerRoutingEmptyState';
import StartPlaceForm from './StartPlaceForm';
import StartPlaceRuleCard from './StartPlaceRuleCard';

const renderAnalyticsFailure: FallbackRender = ({ resetError }) => (
  <PlayerRoutingAnalyticsFailure onRetry={resetError} />
);

export type PlayerRoutingProps = {
  universeId: number;
  rootPlaceId: number;
  experienceName: string;
  // Only shown once settings are saved, and hidden while editing.
  analytics?: ReactElement;
};

const PlayerRouting: FC<PlayerRoutingProps> = ({
  universeId,
  rootPlaceId,
  experienceName,
  analytics,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const {
    data: startPlaceOverride,
    isLoading: isLoadingStartPlaceOverride,
    error: startPlaceOverrideError,
    refetch: refetchStartPlaceOverride,
  } = useStartPlaceOverrideQuery(universeId);
  const { data: placeName } = usePlaceNameQuery(rootPlaceId);
  const { ready: isNewPlayerPlaceFlagReady, value: isNewPlayerPlaceFlagOn } = useFlag(
    enablePlayerRoutingNewPlayerPlace,
    { universeId },
  );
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
  const newPlayerPlaceId = startPlaceOverride?.newPlayerPlaceId || undefined;
  // A saved place stays visible with the flag off, so the creator can still change or clear it.
  const showNewPlayerPlace =
    (isNewPlayerPlaceFlagReady && isNewPlayerPlaceFlagOn) || newPlayerPlaceId !== undefined;

  if (isEditing) {
    return (
      <StartPlaceForm
        universeId={universeId}
        rootPlaceId={rootPlaceId}
        rootPlaceName={rootPlaceName}
        dataStoreLocation={dataStoreLocation}
        newPlayerPlaceId={newPlayerPlaceId}
        showNewPlayerPlace={showNewPlayerPlace}
        onDone={stopEditing}
      />
    );
  }

  if (!dataStoreLocation) {
    return <PlayerRoutingEmptyState rootPlaceName={rootPlaceName} onSetUp={startEditing} />;
  }

  return (
    <>
      {/* A chart that throws shouldn't take the routing settings below down with it. */}
      <ErrorBoundary fallback={renderAnalyticsFailure}>{analytics}</ErrorBoundary>
      <StartPlaceRuleCard
        universeId={universeId}
        rootPlaceName={rootPlaceName}
        dataStoreLocation={dataStoreLocation}
        newPlayerPlaceId={newPlayerPlaceId}
        // The backend treats settings saved before the on/off switch existed as on.
        enabled={startPlaceOverride?.enabled ?? true}
        onEdit={startEditing}
      />
    </>
  );
};

export default PlayerRouting;
