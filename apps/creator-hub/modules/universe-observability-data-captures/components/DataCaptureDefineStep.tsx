import type { FC, ReactNode } from 'react';
import { useCallback, useMemo } from 'react';
import NextLink from 'next/link';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { Button, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import {
  CLIENT_SCENE_QUERY_OPTIONS,
  DATA_CAPTURE_KEY_PATTERN,
  MAX_CAPTURE_COUNT,
  MICROPROFILER_FRAME_COUNTS,
  MIN_CAPTURE_COUNT,
  SERVER_SCENE_QUERY_OPTIONS,
} from '../constants/dataCaptureFormConstants';
import {
  ClientSceneQuery,
  DataCaptureDataType,
  DataCaptureSurface,
  ServerSceneQuery,
  type DataCaptureRequestFormValues,
} from '../types/dataCaptureRequestFormValues';
import {
  getDataCaptureProfile,
  isClientSceneQuery,
  isDataCaptureDataType,
  isDataCaptureSurface,
  isDefineStepValid,
  isServerSceneQuery,
  isReservedDataCaptureKey,
  isValidDataCaptureKey,
  isWholeNumberInRange,
} from '../utils/dataCaptureFormValidation';
import DataCaptureActionBar from './DataCaptureActionBar';
import DataCaptureIntegerField from './DataCaptureIntegerField';
import DataCaptureQueryCheckboxes from './DataCaptureQueryCheckboxes';
import DataCaptureSelectField from './DataCaptureSelectField';

type DataCaptureDefineStepProps = {
  isKeyLocked: boolean;
  universeId: number;
  /** Published keys, once loaded. Unset while that read is loading or has failed. */
  publishedKeys: ReadonlySet<string> | undefined;
  actionBarContainer: HTMLElement | null;
  nextLabel: string;
  cancelLabel: string;
  onNext: () => void;
  onCancel: () => void;
};

const presetFrameCounts = new Set<string>(MICROPROFILER_FRAME_COUNTS);

/**
 * The presets, plus the current value when it is one the form doesn't offer, such as a saved
 * entry written elsewhere. Without it the dropdown could not show the value being edited.
 */
const frameCountOptionsFor = (current: string): { value: string; label: string }[] => {
  const values =
    current === '' || presetFrameCounts.has(current)
      ? [...MICROPROFILER_FRAME_COUNTS]
      : [...MICROPROFILER_FRAME_COUNTS, current].sort((a, b) => Number(a) - Number(b));
  return values.map((frameCount) => ({ value: frameCount, label: frameCount }));
};

const DataCaptureDefineStep: FC<DataCaptureDefineStepProps> = ({
  isKeyLocked,
  universeId,
  publishedKeys,
  actionBarContainer,
  nextLabel,
  cancelLabel,
  onNext,
  onCancel,
}) => {
  const { translate, tPendingTranslation, tPendingHtmlTranslation } =
    useTranslationWrapper(useTranslation());
  const {
    control,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<DataCaptureRequestFormValues>();
  const submitError = errors.root?.serverError?.message;
  const [
    key,
    numberOfCaptures,
    surface,
    dataType,
    clientMicroprofilerFrameCount,
    serverMicroprofilerFrameCount,
    clientSceneQueries,
    serverSceneQueries,
  ] = useWatch({
    control,
    name: [
      'key',
      'numberOfCaptures',
      'surface',
      'dataType',
      'clientMicroprofilerFrameCount',
      'serverMicroprofilerFrameCount',
      'clientSceneQueries',
      'serverSceneQueries',
    ],
  });
  const profile = getDataCaptureProfile(surface, dataType);
  const keyAlreadyExists =
    !isKeyLocked && key.length > 0 && publishedKeys !== undefined && publishedKeys.has(key);
  const isNextDisabled =
    keyAlreadyExists ||
    !isDefineStepValid({
      key,
      numberOfCaptures,
      surface,
      dataType,
      clientMicroprofilerFrameCount,
      serverMicroprofilerFrameCount,
      clientSceneQueries,
      serverSceneQueries,
    });

  const keyLabel = tPendingTranslation(
    'Key',
    'Label for the data capture key field.',
    translationKey('Label.DataCapture.Key', TranslationNamespace.Analytics),
  );
  const keyRestriction = tPendingTranslation(
    'Use letters, numbers, or the symbols . - _ . Up to 250 characters.',
    'Helper text describing the allowed characters and length for a data capture key.',
    translationKey('Description.DataCapture.KeyRestriction', TranslationNamespace.Analytics),
  );
  const keyReserved = tPendingTranslation(
    'A key cannot start with an underscore or contain ".rbx" in any letter case.',
    'Validation message when a data capture key starts with an underscore or contains the reserved segment .rbx in any letter case.',
    translationKey('Error.DataCapture.KeyReserved', TranslationNamespace.AnalyticsObservability),
  );
  const keyExistsMessage: ReactNode = tPendingHtmlTranslation(
    'Key already exists. {linkStart}Edit {key}{linkEnd}.',
    'Validation message shown on the key field when a new data capture uses a key that is already published. {key} is that key. The link opens the page for editing the existing data capture.',
    translationKey('Error.DataCapture.KeyExists', TranslationNamespace.AnalyticsObservability),
    [
      {
        opening: 'linkStart',
        closing: 'linkEnd',
        content: (chunks) => (
          <NextLink href={creatorHub.dashboard.getObservabilityDataCaptureEditUrl(universeId, key)}>
            {chunks}
          </NextLink>
        ),
      },
    ],
    { key },
  );
  const keyLocked = tPendingTranslation(
    'The key cannot be changed.',
    'Helper text shown when editing a data capture whose key is locked.',
    translationKey('Description.DataCapture.KeyLocked', TranslationNamespace.Analytics),
  );
  const captureCountLabel = tPendingTranslation(
    'Number of captures',
    'Label for how many times a data capture should run.',
    translationKey('Label.DataCapture.NumberOfCaptures', TranslationNamespace.Analytics),
  );
  const captureCountError = tPendingTranslation(
    'Enter a whole number from 1 to 50.',
    'Validation message when the number of captures is outside 1 to 50.',
    translationKey('Error.DataCapture.NumberOfCaptures', TranslationNamespace.Analytics),
  );
  const surfaceLabel = tPendingTranslation(
    'Surface',
    'Label for choosing a client or server data capture.',
    translationKey('Label.DataCapture.Surface', TranslationNamespace.Analytics),
  );
  const clientLabel = translate(translationKey('Label.Client', TranslationNamespace.Analytics));
  const serverLabel = translate(translationKey('Label.Server', TranslationNamespace.Analytics));
  const dataTypeLabel = tPendingTranslation(
    'Data type',
    'Label for choosing a microprofiler dump or scene analysis data capture.',
    translationKey('Label.DataCapture.DataType', TranslationNamespace.Analytics),
  );
  const microprofilerLabel = translate(
    translationKey('Heading.ClientSessionMicroprofilerDump', TranslationNamespace.ServerManagement),
  );
  const sceneAnalysisLabel = tPendingTranslation(
    'Scene analysis',
    'Option for a scene analysis data capture.',
    translationKey('Label.DataCapture.DataType.SceneAnalysis', TranslationNamespace.Analytics),
  );
  const frameCountLabel = tPendingTranslation(
    'Frame count',
    'Label for the number of frames included in a microprofiler data capture.',
    translationKey('Label.DataCapture.FrameCount', TranslationNamespace.Analytics),
  );
  const queryLabel = tPendingTranslation(
    'Query',
    'Label for the scene analysis queries included in a data capture.',
    translationKey('Label.DataCapture.Query', TranslationNamespace.Analytics),
  );
  const queryLabels = useMemo(
    () => ({
      [ClientSceneQuery.ScriptMemory]: tPendingTranslation(
        'Script memory',
        'Scene analysis query for script memory.',
        translationKey('Label.DataCapture.Query.ScriptMemory', TranslationNamespace.Analytics),
      ),
      [ClientSceneQuery.InstanceComposition]: tPendingTranslation(
        'Instance composition',
        'Scene analysis query for instance composition.',
        translationKey(
          'Label.DataCapture.Query.InstanceComposition',
          TranslationNamespace.Analytics,
        ),
      ),
      [ClientSceneQuery.TriangleComposition]: tPendingTranslation(
        'Triangle composition',
        'Scene analysis query for triangle composition.',
        translationKey(
          'Label.DataCapture.Query.TriangleComposition',
          TranslationNamespace.Analytics,
        ),
      ),
      [ClientSceneQuery.AnimationMemory]: tPendingTranslation(
        'Animation memory',
        'Scene analysis query for animation memory.',
        translationKey('Label.DataCapture.Query.AnimationMemory', TranslationNamespace.Analytics),
      ),
      [ClientSceneQuery.AudioMemory]: tPendingTranslation(
        'Audio memory',
        'Scene analysis query for audio memory.',
        translationKey('Label.DataCapture.Query.AudioMemory', TranslationNamespace.Analytics),
      ),
      [ServerSceneQuery.UnparentedInstances]: tPendingTranslation(
        'Unparented instances',
        'Scene analysis query for unparented instances.',
        translationKey(
          'Label.DataCapture.Query.UnparentedInstances',
          TranslationNamespace.Analytics,
        ),
      ),
    }),
    [tPendingTranslation],
  );

  const surfaceOptions = useMemo(
    () => [
      { value: DataCaptureSurface.Client, label: clientLabel },
      { value: DataCaptureSurface.Server, label: serverLabel },
    ],
    [clientLabel, serverLabel],
  );
  const dataTypeOptions = useMemo(
    () => [
      { value: DataCaptureDataType.MicroprofilerDump, label: microprofilerLabel },
      { value: DataCaptureDataType.SceneAnalysis, label: sceneAnalysisLabel },
    ],
    [microprofilerLabel, sceneAnalysisLabel],
  );
  const clientFrameCountOptions = useMemo(
    () => frameCountOptionsFor(clientMicroprofilerFrameCount),
    [clientMicroprofilerFrameCount],
  );
  const serverFrameCountOptions = useMemo(
    () => frameCountOptionsFor(serverMicroprofilerFrameCount),
    [serverMicroprofilerFrameCount],
  );
  const clientQueryOptions = useMemo(
    () =>
      CLIENT_SCENE_QUERY_OPTIONS.map((query) => ({
        value: query,
        label: queryLabels[query],
      })),
    [queryLabels],
  );
  const serverQueryOptions = useMemo(
    () =>
      SERVER_SCENE_QUERY_OPTIONS.map((query) => ({
        value: query,
        label: queryLabels[query],
      })),
    [queryLabels],
  );

  const clearCaptureDetails = useCallback(() => {
    setValue('clientMicroprofilerFrameCount', '');
    setValue('serverMicroprofilerFrameCount', '');
    setValue('clientSceneQueries', []);
    setValue('serverSceneQueries', []);
    clearErrors([
      'clientMicroprofilerFrameCount',
      'serverMicroprofilerFrameCount',
      'clientSceneQueries',
      'serverSceneQueries',
    ]);
  }, [clearErrors, setValue]);

  const showKeyError = key.length > 0 && !isValidDataCaptureKey(key);
  // A key made of allowed characters can still be reserved, which gets its own message.
  const isReservedKey = isReservedDataCaptureKey(key) && DATA_CAPTURE_KEY_PATTERN.test(key);
  let keyValidationMessage: string | undefined;
  if (showKeyError) {
    keyValidationMessage = isReservedKey ? keyReserved : keyRestriction;
  }
  const keyHelper = isKeyLocked ? keyLocked : keyRestriction;
  const showCaptureCountError =
    numberOfCaptures.length > 0 &&
    !isWholeNumberInRange(numberOfCaptures, MIN_CAPTURE_COUNT, MAX_CAPTURE_COUNT);

  return (
    <div className='flex flex-col gap-large'>
      <Controller
        name='key'
        control={control}
        render={({ field, fieldState }) => {
          const error =
            keyValidationMessage ??
            (keyAlreadyExists ? keyExistsMessage : undefined) ??
            fieldState.error?.message;
          return (
            <TextInput
              size='Medium'
              label={keyLabel}
              value={field.value}
              isDisabled={isKeyLocked}
              hasError={error !== undefined}
              error={error}
              helperText={error === undefined ? keyHelper : undefined}
              onChange={(event) => {
                field.onChange(event);
                clearErrors('key');
              }}
            />
          );
        }}
      />
      <Controller
        name='numberOfCaptures'
        control={control}
        render={({ field, fieldState }) => (
          <DataCaptureIntegerField
            label={captureCountLabel}
            value={field.value}
            error={showCaptureCountError ? captureCountError : fieldState.error?.message}
            onChange={(nextValue) => {
              field.onChange(nextValue);
              clearErrors('numberOfCaptures');
            }}
          />
        )}
      />
      <Controller
        name='surface'
        control={control}
        render={({ field }) => (
          <DataCaptureSelectField
            label={surfaceLabel}
            value={field.value}
            options={surfaceOptions}
            onChange={(nextValue) => {
              if (!isDataCaptureSurface(nextValue) || nextValue === field.value) {
                return;
              }
              field.onChange(nextValue);
              clearCaptureDetails();
            }}
          />
        )}
      />
      <Controller
        name='dataType'
        control={control}
        render={({ field }) => (
          <DataCaptureSelectField
            label={dataTypeLabel}
            value={field.value}
            options={dataTypeOptions}
            onChange={(nextValue) => {
              if (!isDataCaptureDataType(nextValue) || nextValue === field.value) {
                return;
              }
              field.onChange(nextValue);
              clearCaptureDetails();
            }}
          />
        )}
      />
      {profile === 'clientMicroprofiler' ? (
        <Controller
          name='clientMicroprofilerFrameCount'
          control={control}
          render={({ field, fieldState }) => (
            <DataCaptureSelectField
              label={frameCountLabel}
              value={field.value}
              options={clientFrameCountOptions}
              error={fieldState.error?.message}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearErrors('clientMicroprofilerFrameCount');
              }}
            />
          )}
        />
      ) : null}
      {profile === 'serverMicroprofiler' ? (
        <Controller
          name='serverMicroprofilerFrameCount'
          control={control}
          render={({ field, fieldState }) => (
            <DataCaptureSelectField
              label={frameCountLabel}
              value={field.value}
              options={serverFrameCountOptions}
              error={fieldState.error?.message}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearErrors('serverMicroprofilerFrameCount');
              }}
            />
          )}
        />
      ) : null}
      {profile === 'clientScene' ? (
        <Controller
          name='clientSceneQueries'
          control={control}
          render={({ field, fieldState }) => (
            <DataCaptureQueryCheckboxes
              label={queryLabel}
              options={clientQueryOptions}
              selectedValues={field.value}
              error={fieldState.error?.message}
              onChange={(nextValues) => {
                field.onChange(nextValues.filter(isClientSceneQuery));
                clearErrors('clientSceneQueries');
              }}
            />
          )}
        />
      ) : null}
      {profile === 'serverScene' ? (
        <Controller
          name='serverSceneQueries'
          control={control}
          render={({ field, fieldState }) => (
            <DataCaptureQueryCheckboxes
              label={queryLabel}
              options={serverQueryOptions}
              selectedValues={field.value}
              error={fieldState.error?.message}
              onChange={(nextValues) => {
                field.onChange(nextValues.filter(isServerSceneQuery));
                clearErrors('serverSceneQueries');
              }}
            />
          )}
        />
      ) : null}
      <DataCaptureActionBar actionBarContainer={actionBarContainer} error={submitError}>
        <Button
          variant='Emphasis'
          type='button'
          size='Medium'
          isDisabled={isNextDisabled}
          onClick={onNext}>
          {nextLabel}
        </Button>
        <Button variant='Standard' type='button' size='Medium' onClick={onCancel}>
          {cancelLabel}
        </Button>
      </DataCaptureActionBar>
    </div>
  );
};

export default DataCaptureDefineStep;
