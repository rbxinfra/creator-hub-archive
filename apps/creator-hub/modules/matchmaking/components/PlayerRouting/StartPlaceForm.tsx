import type { FC } from 'react';
import { useCallback } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { DataStoreLocation } from '@rbx/client-matchmaking-api/v1';
import { Button, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useSetStartPlaceOverrideMutation } from '../../hooks/useStartPlaceOverride';
import type { StartPlaceFormValues } from '../../types/StartPlaceFormValues';
import {
  START_PLACE_FIELD_MAX_LENGTH,
  USER_ID_PLACEHOLDER,
  getStartPlaceFormValues,
  hasOnlyUserIdPlaceholder,
  toDataStoreLocation,
} from '../../utils/startPlaceOverrideUtils';

const KEY_TEMPLATE_EXAMPLE = `Player_${USER_ID_PLACEHOLDER}`;
const VALUE_PATH_EXAMPLE = '$.placeId';

export type StartPlaceFormProps = {
  universeId: number;
  rootPlaceName: string;
  dataStoreLocation?: DataStoreLocation;
  onDone: () => void;
};

const StartPlaceForm: FC<StartPlaceFormProps> = ({
  universeId,
  rootPlaceName,
  dataStoreLocation,
  onDone,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const isEditing = !!dataStoreLocation;

  const {
    control,
    handleSubmit,
    formState: { isDirty },
  } = useForm<StartPlaceFormValues>({
    mode: 'onTouched',
    defaultValues: getStartPlaceFormValues(dataStoreLocation),
  });
  const {
    mutateAsync: saveStartPlace,
    isPending,
    isError,
  } = useSetStartPlaceOverrideMutation(universeId);

  const onSubmit = useCallback(
    async (values: StartPlaceFormValues) => {
      try {
        await saveStartPlace(toDataStoreLocation(values));
        onDone();
      } catch {
        // `isError` shows the failure below and keeps the form open so the creator can retry.
      }
    },
    [saveStartPlace, onDone],
  );

  const requiredMessage = translate(
    translationKey('Error.Required', TranslationNamespace.Matchmaking),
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
      <Controller
        name='dataStoreName'
        control={control}
        rules={{ validate: validateRequired }}
        render={({ field, fieldState }) => (
          <TextInput
            {...field}
            id='start-place-data-store-name'
            size='Large'
            isRequired
            maxLength={START_PLACE_FIELD_MAX_LENGTH}
            label={translate(
              translationKey('Label.DataStoreName', TranslationNamespace.Matchmaking),
            )}
            hasError={!!fieldState.error}
            error={fieldState.error?.message}
            helperText={tPendingTranslation(
              "The data store where your experience saves each player's place ID.",
              'Helper text under the data store name field in the Player Routing setup form',
              translationKey(
                'Description.StartPlaceDataStoreName',
                TranslationNamespace.Matchmaking,
              ),
              undefined,
              { fallbackToEnglishWhenMissing: true },
            )}
          />
        )}
      />
      <Controller
        name='keyTemplate'
        control={control}
        rules={{ validate: validateKeyTemplate }}
        render={({ field, fieldState }) => (
          <TextInput
            {...field}
            id='start-place-key-template'
            size='Large'
            isRequired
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
          isDisabled={isPending || (isEditing && !isDirty)}>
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
