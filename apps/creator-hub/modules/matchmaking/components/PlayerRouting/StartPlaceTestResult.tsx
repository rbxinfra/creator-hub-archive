import type { FC } from 'react';
import type { DataStoreLocation } from '@rbx/client-matchmaking-api/v1';
import { StartPlaceOverrideTestResult } from '@rbx/client-matchmaking-api/v1';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { usePlaceNameQuery } from '../../hooks/usePlaceNameQuery';
import type { StartPlaceTestOutcome } from '../../hooks/useStartPlaceOverride';
import { getDataStoreKey } from '../../utils/startPlaceOverrideUtils';

type StartsInPlaceProps = {
  placeName: string;
  reason: string;
};

const StartsInPlace: FC<StartsInPlaceProps> = ({ placeName, reason }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <>
      <span className='text-body-medium content-emphasis'>
        {tPendingTranslation(
          'Starts in {placeName}',
          'Where a tested player would start, in the Player Routing test results. {placeName} is the name of a place in the experience.',
          translationKey('Message.StartPlaceTestStartsIn', TranslationNamespace.Matchmaking),
          { placeName },
          { fallbackToEnglishWhenMissing: true },
        )}
      </span>
      <span className='text-body-small content-muted'>{reason}</span>
    </>
  );
};

type StartsInPlaceWithIdProps = {
  placeId: number;
  reason: string;
};

const StartsInPlaceWithId: FC<StartsInPlaceWithIdProps> = ({ placeId, reason }) => {
  const { data: placeName } = usePlaceNameQuery(placeId);
  // Use the place ID until the name loads or if it fails.
  return <StartsInPlace placeName={placeName || String(placeId)} reason={reason} />;
};

export type StartPlaceTestResultProps = {
  outcome: StartPlaceTestOutcome;
  rootPlaceName: string;
  dataStoreLocation: DataStoreLocation;
};

const StartPlaceTestResult: FC<StartPlaceTestResultProps> = ({
  outcome: { userId, response },
  rootPlaceName,
  dataStoreLocation,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  // The saved place, or the place for new players when nothing is saved.
  const resultPlaceId = String(response?.placeId ?? '');
  const dataStoreKey = getDataStoreKey(dataStoreLocation.keyTemplate ?? '', userId);

  let reason: string | undefined;
  switch (response?.result) {
    case StartPlaceOverrideTestResult.Found:
      if (response.placeId) {
        return (
          <StartsInPlaceWithId
            placeId={response.placeId}
            reason={tPendingTranslation(
              'This is their saved place.',
              "Reason in the Player Routing test results when the player's saved place passes every check",
              translationKey('Message.StartPlaceTestFound', TranslationNamespace.Matchmaking),
              undefined,
              { fallbackToEnglishWhenMissing: true },
            )}
          />
        );
      }
      break;
    case StartPlaceOverrideTestResult.NewPlayerPlace:
      if (response.placeId) {
        return (
          <StartsInPlaceWithId
            placeId={response.placeId}
            reason={tPendingTranslation(
              'New player. Nothing is saved under the key {key}.',
              'Reason in the Player Routing test results when the player has no data store entry, so they start in the new player start place. {key} is the data store key that was read, like Player_12345.',
              translationKey('Message.StartPlaceTestNewPlayer', TranslationNamespace.Matchmaking),
              { key: dataStoreKey },
              { fallbackToEnglishWhenMissing: true },
            )}
          />
        );
      }
      break;
    case StartPlaceOverrideTestResult.NoOverrideConfigured:
      reason = tPendingTranslation(
        "Player Routing isn't set up.",
        'Reason in the Player Routing test results when the experience has no Player Routing settings',
        translationKey('Message.StartPlaceTestNotSetUp', TranslationNamespace.Matchmaking),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.DataStoreEntryNotFound:
      reason = tPendingTranslation(
        'No saved place yet. Nothing is saved under the key {key}.',
        'Reason in the Player Routing test results when the player has no data store entry, which is normal for new players. {key} is the data store key that was read, like Player_12345.',
        translationKey('Message.StartPlaceTestNoSavedPlace', TranslationNamespace.Matchmaking),
        { key: dataStoreKey },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.ReturningPlayerNoSavedPlace:
      reason = tPendingTranslation(
        "Returning player without a saved place. What's saved under the key {key} isn't a place ID.",
        "Reason in the Player Routing test results when the player has a data store entry that isn't a place ID, so they aren't treated as a new player. {key} is the data store key that was read, like Player_12345.",
        translationKey(
          'Message.StartPlaceTestReturningPlayerNoSavedPlace',
          TranslationNamespace.Matchmaking,
        ),
        { key: dataStoreKey },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.DataStoreNotFound:
      reason = tPendingTranslation(
        "The data store {dataStoreName} doesn't exist.",
        "Reason in the Player Routing test results when the saved data store doesn't exist. {dataStoreName} is the creator's data store name.",
        translationKey('Message.StartPlaceTestDataStoreNotFound', TranslationNamespace.Matchmaking),
        { dataStoreName: dataStoreLocation.dataStoreName ?? '' },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.DataStoreError:
      reason = tPendingTranslation(
        "Couldn't read their saved data. This is usually temporary, so try again.",
        'Reason in the Player Routing test results when reading the data store fails on the Roblox side',
        translationKey('Message.StartPlaceTestDataStoreError', TranslationNamespace.Matchmaking),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.FieldMissing:
      reason = tPendingTranslation(
        'Their saved data has nothing at {valuePath}.',
        "Reason in the Player Routing test results when the player's data store entry has no value at the value path. {valuePath} is a path like $.placeId.",
        translationKey('Message.StartPlaceTestFieldMissing', TranslationNamespace.Matchmaking),
        { valuePath: dataStoreLocation.valuePath || '$' },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.ValueParseFailure:
      reason = tPendingTranslation(
        "The saved value {savedValue} isn't a place ID.",
        'Reason in the Player Routing test results when the saved value is not a place ID. {savedValue} is the value as saved, like "World2".',
        translationKey('Message.StartPlaceTestNotPlaceId', TranslationNamespace.Matchmaking),
        { savedValue: response.savedValue ?? '' },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.PlaceNotInExperience:
      reason = tPendingTranslation(
        "Saved place {placeId} isn't in this experience.",
        "Reason in the Player Routing test results when the saved place belongs to another experience or doesn't exist. {placeId} is a place ID.",
        translationKey(
          'Message.StartPlaceTestPlaceNotInExperience',
          TranslationNamespace.Matchmaking,
        ),
        { placeId: resultPlaceId },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.PlaceNotPublished:
      reason = tPendingTranslation(
        "Saved place {placeId} isn't published.",
        "Reason in the Player Routing test results when the saved place hasn't been published. {placeId} is a place ID.",
        translationKey('Message.StartPlaceTestPlaceNotPublished', TranslationNamespace.Matchmaking),
        { placeId: resultPlaceId },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.NewPlayerPlaceNotInExperience:
      reason = tPendingTranslation(
        "New player. The new player start place, {placeId}, isn't in this experience.",
        "Reason in the Player Routing test results when a player with nothing saved can't start in the new player start place because it belongs to another experience or doesn't exist. {placeId} is a place ID.",
        translationKey(
          'Message.StartPlaceTestNewPlayerPlaceNotInExperience',
          TranslationNamespace.Matchmaking,
        ),
        { placeId: resultPlaceId },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.NewPlayerPlaceNotPublished:
      reason = tPendingTranslation(
        "New player. The new player start place, {placeId}, isn't published.",
        "Reason in the Player Routing test results when a player with nothing saved can't start in the new player start place because it hasn't been published. {placeId} is a place ID.",
        translationKey(
          'Message.StartPlaceTestNewPlayerPlaceNotPublished',
          TranslationNamespace.Matchmaking,
        ),
        { placeId: resultPlaceId },
        { fallbackToEnglishWhenMissing: true },
      );
      break;
    case StartPlaceOverrideTestResult.UserNotFound:
      return (
        <span className='text-body-medium content-system-alert'>
          {tPendingTranslation(
            'No user has this ID.',
            "Error in the Player Routing test results when the tested user ID doesn't belong to any user",
            translationKey('Error.StartPlaceTestUserNotFound', TranslationNamespace.Matchmaking),
            undefined,
            { fallbackToEnglishWhenMissing: true },
          )}
        </span>
      );
    case StartPlaceOverrideTestResult.Invalid:
    case undefined:
      break;
  }

  if (!reason) {
    return (
      <span className='text-body-medium content-system-alert'>
        {tPendingTranslation(
          "Couldn't test this user. Try again.",
          'Error in the Player Routing test results when testing one of the user IDs fails',
          translationKey('Error.StartPlaceTestFailed', TranslationNamespace.Matchmaking),
          undefined,
          { fallbackToEnglishWhenMissing: true },
        )}
      </span>
    );
  }

  // Players whose saved place can't be used start in the start place.
  return <StartsInPlace placeName={rootPlaceName} reason={reason} />;
};

export default StartPlaceTestResult;
