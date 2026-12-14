import type { ChangeEvent, FC } from 'react';
import { useCallback, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { DataStoreLocation } from '@rbx/client-matchmaking-api/v1';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Alert, Button, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useDataStoreNamesQuery } from '../../hooks/useDataStoreNamesQuery';
import { useSetStartPlaceOverrideMutation } from '../../hooks/useStartPlaceOverride';
import type { StartPlaceFormValues } from '../../types/StartPlaceFormValues';
import {
  START_PLACE_FIELD_MAX_LENGTH,
  USER_ID_PLACEHOLDER,
  getStartPlaceFormValues,
  hasOnlyUserIdPlaceholder,
  hasUserIdPlaceholder,
  toDataStoreLocation,
} from '../../utils/startPlaceOverrideUtils';
import StartPlaceDataStoreField from './StartPlaceDataStoreField';
import StartPlaceNewPlayerPlaceField from './StartPlaceNewPlayerPlaceField';

const KEY_TEMPLATE_EXAMPLE = `Player_${USER_ID_PLACEHOLDER}`;
const VALUE_PATH_EXAMPLE = '$.placeId';
const DATA_STORES_DOCS_URL = `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/cloud-services/data-stores`;

export type StartPlaceFormProps = {
  universeId: number;
  rootPlaceId: number;
  rootPlaceName: string;
  dataStoreLocation?: DataStoreLocation;
  newPlayerPlaceId?: number;
  // Keep this on while a place for new players is saved. The {UserId} check only runs while
  // the field is shown.
  showNewPlayerPlace: boolean;
  onDone: () => void;
};

const StartPlaceForm: FC<StartPlaceFormProps> = ({
  universeId,
  rootPlaceId,
  rootPlaceName,
  dataStoreLocation,
  newPlayerPlaceId,
  showNewPlayerPlace,
  onDone,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const isEditing = !!dataStoreLocation;

  const {
    control,
    handleSubmit,
    setError,
    formState: { isDirty },
  } = useForm<StartPlaceFormValues>({
    mode: 'onTouched',
    defaultValues: getStartPlaceFormValues(dataStoreLocation, newPlayerPlaceId),
  });
  const {
    mutateAsync: saveStartPlace,
    isPending,
    isError,
  } = useSetStartPlaceOverrideMutation(universeId);
  const { data: dataStoreNames, isError: isDataStoreListError } = useDataStoreNamesQuery(
    universeId,
    '',
  );
  // A data store is listed only after the experience first saves to it. A saved setup's data
  // store may not be listed, and a failed reload keeps the last list even if it was empty.
  const hasNoDataStores = !isEditing && !isDataStoreListError && dataStoreNames?.length === 0;
  // A name typed while the list couldn't load may be a typo, so once the list loads it's only a
  // search and the creator has to choose a listed data store.
  const [isDataStoreNameTyped, setIsDataStoreNameTyped] = useState(false);
  const mustChooseDataStore = isDataStoreNameTyped && !isDataStoreListError;
  const viewDetailsLabel = translate(
    translationKey('Action.ViewDetails', TranslationNamespace.Creations),
  );
  const requiredMessage = translate(
    translationKey('Error.Required', TranslationNamespace.Matchmaking),
  );

  const onSubmit = useCallback(
    async (values: StartPlaceFormValues) => {
      // Checked here rather than in the field's rules, which still have the old state when
      // choosing a data store revalidates the field.
      if (mustChooseDataStore) {
        setError('dataStoreName', { message: requiredMessage }, { shouldFocus: true });
        return;
      }
      try {
        await saveStartPlace({
          dataStoreLocation: toDataStoreLocation(values),
          newPlayerPlaceId: values.newPlayerPlaceId ?? undefined,
        });
        onDone();
      } catch {
        // `isError` shows the failure below and keeps the form open so the creator can retry.
      }
    },
    [mustChooseDataStore, setError, requiredMessage, saveStartPlace, onDone],
  );

  const placeholderMessage = tPendingTranslation(
    'Key templates can only use {placeholder} as a placeholder.',
    'Error under the key template field. {placeholder} is the literal text {UserId}.',
    translationKey('Error.StartPlaceKeyTemplatePlaceholder', TranslationNamespace.Matchmaking),
    { placeholder: USER_ID_PLACEHOLDER },
    { fallbackToEnglishWhenMissing: true },
  );

  const validateRequired = useCallback(
    (value: string) => value.trim().length > 0 || requiredMessage,
    [requiredMessage],
  );
  const validateKeyTemplate = useCallback(
    (value: string) => {
      if (value.trim().length === 0) {
        return requiredMessage;
      }
      return hasOnlyUserIdPlaceholder(value) || placeholderMessage;
    },
    [requiredMessage, placeholderMessage],
  );

  const newPlayerPlaceMessage = tPendingTranslation(
    'To start new players in another place, include {placeholder} in the key template.',
    'Error under the new player start place field when the key template has no {UserId}, so new players have no entry of their own. {placeholder} is the literal text {UserId}.',
    translationKey('Error.StartPlaceNewPlayerPlaceUserId', TranslationNamespace.Matchmaking),
    { placeholder: USER_ID_PLACEHOLDER },
    { fallbackToEnglishWhenMissing: true },
  );
  const validateNewPlayerPlace = useCallback(
    (value: number | null, { keyTemplate }: StartPlaceFormValues) =>
      !value || hasUserIdPlaceholder(keyTemplate) || newPlayerPlaceMessage,
    [newPlayerPlaceMessage],
  );

  return (
    <form
      className='flex flex-col gap-xlarge padding-y-xlarge max-width-[720px]'
      noValidate
      onSubmit={handleSubmit(onSubmit)}>
      <div className='flex flex-col gap-small'>
        <h2 className='text-heading-medium content-emphasis margin-none'>
          {tPendingTranslation(
            'Start in saved place',
            'Title of the Player Routing setting, which starts each player in the place saved for them',
            translationKey('Heading.StartInSavedPlace', TranslationNamespace.Matchmaking),
            undefined,
            { fallbackToEnglishWhenMissing: true },
          )}
        </h2>
        <p className='text-body-large content-default margin-none'>
          {tPendingTranslation(
            "Tell us where your experience saves each player's place ID. Players without a saved place start in {placeName}.",
            "Description above the Player Routing setup form. {placeName} is the name of the experience's start place.",
            translationKey('Description.StartPlaceForm', TranslationNamespace.Matchmaking),
            { placeName: rootPlaceName },
            { fallbackToEnglishWhenMissing: true },
          )}
        </p>
      </div>
      {hasNoDataStores ? (
        <Alert
          severity='Warning'
          variant='Feedback'
          hasCloseAffordance={false}
          primaryActionLabel={viewDetailsLabel}
          primaryActionLinkTarget={
            <a href={DATA_STORES_DOCS_URL} target='_blank' rel='noreferrer'>
              {viewDetailsLabel}
            </a>
          }>
          {tPendingTranslation(
            "This experience doesn't have any data stores yet. Once it saves each player's place ID to a data store, you can choose that data store here.",
            'Warning above the Player Routing setup form when the experience has no data stores, so the form is turned off',
            translationKey('Message.StartPlaceNoDataStores', TranslationNamespace.Matchmaking),
            undefined,
            { fallbackToEnglishWhenMissing: true },
          )}
        </Alert>
      ) : null}
      <Controller
        name='dataStoreName'
        control={control}
        rules={{ validate: validateRequired }}
        render={({ field, fieldState }) => {
          const label = translate(
            translationKey('Label.DataStoreName', TranslationNamespace.Matchmaking),
          );
          const helperText = tPendingTranslation(
            "The data store where your experience saves each player's place ID.",
            'Helper text under the data store name field in the Player Routing setup form',
            translationKey('Description.StartPlaceDataStoreName', TranslationNamespace.Matchmaking),
            undefined,
            { fallbackToEnglishWhenMissing: true },
          );
          // Without the list of data stores, let the creator type the name instead.
          return isDataStoreListError ? (
            <TextInput
              {...field}
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                setIsDataStoreNameTyped(true);
                field.onChange(event);
              }}
              id='start-place-data-store-name'
              size='Large'
              isRequired
              maxLength={START_PLACE_FIELD_MAX_LENGTH}
              label={label}
              hasError={!!fieldState.error}
              error={fieldState.error?.message}
              helperText={helperText}
            />
          ) : (
            <StartPlaceDataStoreField
              ref={field.ref}
              universeId={universeId}
              value={mustChooseDataStore ? '' : field.value}
              defaultSearchText={mustChooseDataStore ? field.value : undefined}
              onChange={(dataStoreName) => {
                setIsDataStoreNameTyped(false);
                field.onChange(dataStoreName);
              }}
              onBlur={field.onBlur}
              label={label}
              helperText={helperText}
              error={fieldState.error?.message}
              isDisabled={hasNoDataStores}
            />
          );
        }}
      />
      <Controller
        name='keyTemplate'
        control={control}
        rules={{ validate: validateKeyTemplate, deps: 'newPlayerPlaceId' }}
        render={({ field, fieldState }) => (
          <TextInput
            {...field}
            id='start-place-key-template'
            size='Large'
            isRequired
            isDisabled={hasNoDataStores}
            maxLength={START_PLACE_FIELD_MAX_LENGTH}
            label={translate(
              translationKey('Label.DataStoreKeyTemplate', TranslationNamespace.Matchmaking),
            )}
            hasError={!!fieldState.error}
            error={fieldState.error?.message}
            helperText={tPendingTranslation(
              "The key of each player's entry. {placeholder} is replaced with the player's user ID, for example {example}.",
              'Helper text under the key template field. {placeholder} is the literal text {UserId}; {example} is a sample key template.',
              translationKey('Description.StartPlaceKeyTemplate', TranslationNamespace.Matchmaking),
              { placeholder: USER_ID_PLACEHOLDER, example: KEY_TEMPLATE_EXAMPLE },
              { fallbackToEnglishWhenMissing: true },
            )}
          />
        )}
      />
      <Controller
        name='valuePath'
        control={control}
        render={({ field }) => (
          <TextInput
            {...field}
            id='start-place-value-path'
            size='Large'
            isDisabled={hasNoDataStores}
            maxLength={START_PLACE_FIELD_MAX_LENGTH}
            label={translate(
              translationKey('Label.DataStoreValuePath', TranslationNamespace.Matchmaking),
            )}
            helperText={tPendingTranslation(
              'If the entry is a JSON object, the path to the place ID, for example {example}. Leave this blank if the entry is just the place ID.',
              'Helper text under the optional value path field. {example} is a sample JSONPath.',
              translationKey('Description.StartPlaceValuePath', TranslationNamespace.Matchmaking),
              { example: VALUE_PATH_EXAMPLE },
              { fallbackToEnglishWhenMissing: true },
            )}
          />
        )}
      />
      <Controller
        name='scope'
        control={control}
        render={({ field }) => (
          <TextInput
            {...field}
            id='start-place-scope'
            size='Large'
            isDisabled={hasNoDataStores}
            maxLength={START_PLACE_FIELD_MAX_LENGTH}
            label={translate(
              translationKey('Label.DataStoreScope', TranslationNamespace.Matchmaking),
            )}
            helperText={translate(
              translationKey('Description.DataStoreScope', TranslationNamespace.Matchmaking),
            )}
          />
        )}
      />
      {showNewPlayerPlace ? (
        <Controller
          name='newPlayerPlaceId'
          control={control}
          rules={{ validate: validateNewPlayerPlace }}
          render={({ field, fieldState }) => (
            <StartPlaceNewPlayerPlaceField
              ref={field.ref}
              universeId={universeId}
              rootPlaceId={rootPlaceId}
              rootPlaceName={rootPlaceName}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              isDisabled={hasNoDataStores}
            />
          )}
        />
      ) : null}
      {isError ? (
        <span className='text-body-medium content-system-alert' role='alert'>
          {tPendingTranslation(
            "Couldn't save your settings. Try again.",
            'Error shown when saving the Player Routing settings fails',
            translationKey('Error.StartPlaceSave', TranslationNamespace.Matchmaking),
            undefined,
            { fallbackToEnglishWhenMissing: true },
          )}
        </span>
      ) : null}
      <div className='flex gap-small'>
        <Button
          type='submit'
          variant='Emphasis'
          size='Medium'
          isLoading={isPending}
          isDisabled={isPending || hasNoDataStores || (isEditing && !isDirty)}>
          {translate(translationKey('Action.Save', TranslationNamespace.Controls))}
        </Button>
        <Button
          type='button'
          variant='Standard'
          size='Medium'
          isDisabled={isPending}
          onClick={onDone}>
          {translate(translationKey('Action.Cancel', TranslationNamespace.Controls))}
        </Button>
      </div>
    </form>
  );
};

export default StartPlaceForm;
