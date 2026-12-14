import type { FC } from 'react';
import { Fragment, useCallback, useMemo, useState } from 'react';
import type { DataStoreLocation } from '@rbx/client-matchmaking-api/v1';
import { Button, Card, Divider, Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { usePlaceNameQuery } from '../../hooks/usePlaceNameQuery';
import { useSetStartPlaceOverrideEnabledMutation } from '../../hooks/useStartPlaceOverride';
import DeleteStartPlaceDialog from './DeleteStartPlaceDialog';
import TestStartPlaceDialog from './TestStartPlaceDialog';

export type StartPlaceRuleCardProps = {
  universeId: number;
  rootPlaceName: string;
  dataStoreLocation: DataStoreLocation;
  newPlayerPlaceId?: number;
  enabled: boolean;
  onEdit: () => void;
};

const StartPlaceRuleCard: FC<StartPlaceRuleCardProps> = ({
  universeId,
  rootPlaceName,
  dataStoreLocation,
  newPlayerPlaceId,
  enabled,
  onEdit,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const openDeleteDialog = useCallback(() => setIsDeleteDialogOpen(true), []);
  const closeDeleteDialog = useCallback(() => setIsDeleteDialogOpen(false), []);
  const [isTestDialogOpen, setIsTestDialogOpen] = useState(false);
  const openTestDialog = useCallback(() => setIsTestDialogOpen(true), []);
  const closeTestDialog = useCallback(() => setIsTestDialogOpen(false), []);
  const {
    mutate: setEnabled,
    isPending: isSettingEnabled,
    isError: hasSetEnabledError,
    variables: pendingEnabled,
  } = useSetStartPlaceOverrideEnabledMutation(universeId);
  const isOn = isSettingEnabled && pendingEnabled !== undefined ? pendingEnabled : enabled;
  const { data: newPlayerPlaceName } = usePlaceNameQuery(newPlayerPlaceId);
  // Use the place ID until the name loads or if it fails.
  const newPlayerPlace = newPlayerPlaceId ? newPlayerPlaceName || String(newPlayerPlaceId) : '';

  const details = useMemo(
    () =>
      [
        { labelKey: 'Label.DataStoreName', value: dataStoreLocation.dataStoreName },
        { labelKey: 'Label.DataStoreKeyTemplate', value: dataStoreLocation.keyTemplate },
        { labelKey: 'Label.DataStoreValuePath', value: dataStoreLocation.valuePath },
        { labelKey: 'Label.DataStoreScope', value: dataStoreLocation.scope },
      ].filter((detail): detail is { labelKey: string; value: string } => !!detail.value),
    [dataStoreLocation],
  );

  let summary = tPendingTranslation(
    'Disabled. Everyone starts in {placeName}.',
    "Summary of the saved Player Routing setting while it's disabled. {placeName} is the name of the experience's start place.",
    translationKey('Description.StartInSavedPlaceOff', TranslationNamespace.Matchmaking),
    { placeName: rootPlaceName },
    { fallbackToEnglishWhenMissing: true },
  );
  if (isOn && newPlayerPlace) {
    summary = tPendingTranslation(
      'Players start in the place saved for them in {dataStoreName}. New players start in {newPlayerPlaceName}, and other players without a saved place start in {placeName}.',
      "Summary of the saved Player Routing setting with a new player start place. {dataStoreName} is the creator's data store name; {newPlayerPlaceName} is the name of the new player start place; {placeName} is the name of the experience's start place.",
      translationKey(
        'Description.StartInSavedPlaceRuleWithNewPlayerPlace',
        TranslationNamespace.Matchmaking,
      ),
      {
        dataStoreName: dataStoreLocation.dataStoreName ?? '',
        newPlayerPlaceName: newPlayerPlace,
        placeName: rootPlaceName,
      },
      { fallbackToEnglishWhenMissing: true },
    );
  } else if (isOn) {
    summary = tPendingTranslation(
      'Players start in the place saved for them in {dataStoreName}. Players without a saved place start in {placeName}.',
      "Summary of the saved Player Routing setting. {dataStoreName} is the creator's data store name; {placeName} is the name of the experience's start place.",
      translationKey('Description.StartInSavedPlaceRule', TranslationNamespace.Matchmaking),
      { dataStoreName: dataStoreLocation.dataStoreName ?? '', placeName: rootPlaceName },
      { fallbackToEnglishWhenMissing: true },
    );
  }

  return (
    <div className='padding-y-xlarge'>
      <Card variant='Standard'>
        <div className='flex flex-col gap-large'>
          <div className='flex wrap items-center gap-medium'>
            {/* When the summary would get narrower than 320px, the buttons wrap onto their own line. */}
            <div className='flex items-center gap-medium fill min-width-0 basis-[320px]'>
              <Toggle
                size='Medium'
                aria-label={tPendingTranslation(
                  'Player Routing',
                  'Screen reader label for the switch that turns Player Routing on or off',
                  translationKey('Label.PlayerRoutingToggle', TranslationNamespace.Matchmaking),
                  undefined,
                  { fallbackToEnglishWhenMissing: true },
                )}
                isChecked={isOn}
                isDisabled={isSettingEnabled}
                onCheckedChange={setEnabled}
              />
              <div className='flex flex-col gap-xxsmall fill min-width-0'>
                <h2 className='text-title-large content-emphasis margin-none'>
                  {tPendingTranslation(
                    'Start in saved place',
                    'Title of the Player Routing setting, which starts each player in the place saved for them',
                    translationKey('Heading.StartInSavedPlace', TranslationNamespace.Matchmaking),
                    undefined,
                    { fallbackToEnglishWhenMissing: true },
                  )}
                </h2>
                <p className='text-body-medium content-default margin-none [overflow-wrap:anywhere]'>
                  {summary}
                </p>
              </div>
            </div>
            <div className='flex wrap items-center gap-small'>
              <Button variant='Standard' size='Small' onClick={openTestDialog}>
                {tPendingTranslation(
                  'Test with user ID',
                  'Button on the Player Routing card, and title of the dialog it opens, where creators check where players would start',
                  translationKey('Action.TestStartPlace', TranslationNamespace.Matchmaking),
                  undefined,
                  { fallbackToEnglishWhenMissing: true },
                )}
              </Button>
              <Button variant='Standard' size='Small' onClick={onEdit}>
                {translate(translationKey('Action.Edit', TranslationNamespace.Controls))}
              </Button>
              <Button variant='Standard' size='Small' onClick={openDeleteDialog}>
                {translate(translationKey('Action.Delete', TranslationNamespace.Controls))}
              </Button>
            </div>
          </div>
          <Divider />
          <div className='flex gap-medium'>
            {/* Same width as the Medium toggle, so the details line up with the title. */}
            <div className='width-1000 shrink-0' />
            <div className='flex flex-col gap-medium fill min-width-0'>
              <dl className='grid [grid-template-columns:max-content_minmax(0,1fr)] gap-x-xxlarge gap-y-small margin-none'>
                {details.map(({ labelKey, value }) => (
                  <Fragment key={labelKey}>
                    <dt className='text-body-medium content-muted'>
                      {translate(translationKey(labelKey, TranslationNamespace.Matchmaking))}
                    </dt>
                    <dd className='text-body-medium content-emphasis margin-none [overflow-wrap:anywhere]'>
                      {value}
                    </dd>
                  </Fragment>
                ))}
                {newPlayerPlace ? (
                  <>
                    <dt className='text-body-medium content-muted'>
                      {tPendingTranslation(
                        'New player start place',
                        'Label of the field in the Player Routing setup form where creators choose where players start when nothing is saved for them yet',
                        translationKey(
                          'Label.StartPlaceNewPlayerPlace',
                          TranslationNamespace.Matchmaking,
                        ),
                        undefined,
                        { fallbackToEnglishWhenMissing: true },
                      )}
                    </dt>
                    <dd className='text-body-medium content-emphasis margin-none [overflow-wrap:anywhere]'>
                      {newPlayerPlace}
                    </dd>
                  </>
                ) : null}
              </dl>
              {hasSetEnabledError ? (
                <span className='text-body-medium content-system-alert' role='alert'>
                  {tPendingTranslation(
                    "Couldn't update your settings. Try again.",
                    'Error shown when turning Player Routing on or off fails',
                    translationKey('Error.StartPlaceToggle', TranslationNamespace.Matchmaking),
                    undefined,
                    { fallbackToEnglishWhenMissing: true },
                  )}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </Card>
      <DeleteStartPlaceDialog
        open={isDeleteDialogOpen}
        universeId={universeId}
        rootPlaceName={rootPlaceName}
        onClose={closeDeleteDialog}
      />
      <TestStartPlaceDialog
        open={isTestDialogOpen}
        universeId={universeId}
        rootPlaceName={rootPlaceName}
        dataStoreLocation={dataStoreLocation}
        enabled={isOn}
        onClose={closeTestDialog}
      />
    </div>
  );
};

export default StartPlaceRuleCard;
