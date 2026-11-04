import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { Button, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  CLIENT_SCENE_QUERY_OPTIONS,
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
  isValidDataCaptureKey,
  isWholeNumberInRange,
} from '../utils/dataCaptureFormValidation';
import DataCaptureActionBar from './DataCaptureActionBar';
import DataCaptureIntegerField from './DataCaptureIntegerField';
import DataCaptureQueryCheckboxes from './DataCaptureQueryCheckboxes';
import DataCaptureSelectField from './DataCaptureSelectField';

type DataCaptureDefineStepProps = {
  isKeyLocked: boolean;
  actionBarContainer: HTMLElement | null;
  nextLabel: string;
  cancelLabel: string;
  onNext: () => void;
  onCancel: () => void;
};

const DataCaptureDefineStep: FC<DataCaptureDefineStepProps> = ({
  isKeyLocked,
  actionBarContainer,
  nextLabel,
  cancelLabel,
  onNext,
  onCancel,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { control, setValue } = useFormContext<DataCaptureRequestFormValues>();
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
  const isNextDisabled = !isDefineStepValid({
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
  const frameCountOptions = useMemo(
    () =>
      MICROPROFILER_FRAME_COUNTS.map((frameCount) => ({
        value: frameCount,
        label: frameCount,
      })),
    [],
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
  }, [setValue]);

  const showKeyError = key.length > 0 && !isValidDataCaptureKey(key);
  const keyHelper = isKeyLocked ? keyLocked : keyRestriction;
  const showCaptureCountError =
    numberOfCaptures.length > 0 &&
    !isWholeNumberInRange(numberOfCaptures, MIN_CAPTURE_COUNT, MAX_CAPTURE_COUNT);

  return (
    <div className='flex flex-col gap-large'>
      <Controller
        name='key'
        control={control}
        render={({ field }) => (
          <TextInput
            size='Medium'
            label={keyLabel}
            value={field.value}
            isDisabled={isKeyLocked}
            hasError={showKeyError}
            error={showKeyError ? keyRestriction : undefined}
            helperText={showKeyError ? undefined : keyHelper}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        name='numberOfCaptures'
        control={control}
        render={({ field }) => (
          <DataCaptureIntegerField
            label={captureCountLabel}
            value={field.value}
            error={showCaptureCountError ? captureCountError : undefined}
            onChange={field.onChange}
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
          render={({ field }) => (
            <DataCaptureSelectField
              label={frameCountLabel}
              value={field.value}
              options={frameCountOptions}
              onChange={field.onChange}
            />
          )}
        />
      ) : null}
      {profile === 'serverMicroprofiler' ? (
        <Controller
          name='serverMicroprofilerFrameCount'
          control={control}
          render={({ field }) => (
            <DataCaptureSelectField
              label={frameCountLabel}
              value={field.value}
              options={frameCountOptions}
              onChange={field.onChange}
            />
          )}
        />
      ) : null}
      {profile === 'clientScene' ? (
        <Controller
          name='clientSceneQueries'
          control={control}
          render={({ field }) => (
            <DataCaptureQueryCheckboxes
              label={queryLabel}
              options={clientQueryOptions}
              selectedValues={field.value}
              onChange={(nextValues) => {
                field.onChange(nextValues.filter(isClientSceneQuery));
              }}
            />
          )}
        />
      ) : null}
      {profile === 'serverScene' ? (
        <Controller
          name='serverSceneQueries'
          control={control}
          render={({ field }) => (
            <DataCaptureQueryCheckboxes
              label={queryLabel}
              options={serverQueryOptions}
              selectedValues={field.value}
              onChange={(nextValues) => {
                field.onChange(nextValues.filter(isServerSceneQuery));
              }}
            />
          )}
        />
      ) : null}
      <DataCaptureActionBar actionBarContainer={actionBarContainer}>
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
