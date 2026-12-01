import type { FC } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { Button, Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { NumericRangeField } from '@modules/charts-generic/components/NumericRangeField';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useObservabilityDimensionOptions from '@modules/universe-observability/hooks/useObservabilityDimensionOptions';
import useObservabilityPlaceOptions from '@modules/universe-observability/hooks/useObservabilityPlaceOptions';
import {
  MAX_MEMORY_USAGE_PERCENTAGE,
  MIN_MEMORY_USAGE_PERCENTAGE,
} from '../constants/dataCaptureFormConstants';
import {
  DataCaptureSurface,
  type DataCaptureRequestFormValues,
} from '../types/dataCaptureRequestFormValues';
import { secondsRangeToSave } from '../utils/dataCaptureConfigMapping';
import {
  isOptionalPercentageRange,
  isOptionalPositiveWholeNumber,
  isOptionalUInt32Range,
  MAX_DURATION_MINUTES,
  MAX_UINT32_BOUND,
} from '../utils/dataCaptureFormValidation';
import DataCaptureActionBar from './DataCaptureActionBar';
import DataCaptureIntegerField from './DataCaptureIntegerField';
import DataCapturePlaceSelect from './DataCapturePlaceSelect';
import DataCaptureSelectField from './DataCaptureSelectField';

const dataCaptureNumericRangeFieldProps = {
  size: 'Medium',
  swapInvertedBoundsOnBlur: true,
} as const;

const formatBound = (bound: number): string =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bound);

type DataCaptureTargetingStepProps = {
  universeId: number;
  actionBarContainer: HTMLElement | null;
  nextLabel: string;
  backLabel: string;
  /** True while the request is being saved. The fields, Next and Back wait until it finishes. */
  isSaving: boolean;
  onNext: () => void;
  onBack: () => void;
};

const DataCaptureTargetingStep: FC<DataCaptureTargetingStepProps> = ({
  universeId,
  actionBarContainer,
  nextLabel,
  backLabel,
  isSaving,
  onNext,
  onBack,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    control,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<DataCaptureRequestFormValues>();
  const submitError = errors.root?.serverError?.message;
  const platformOptions = useObservabilityDimensionOptions(RAQIV2Dimension.Platform);
  const operatingSystemOptions = useObservabilityDimensionOptions(RAQIV2Dimension.OperatingSystem);
  const { places } = useObservabilityPlaceOptions(universeId > 0 ? universeId : undefined);
  const surface = useWatch({ control, name: 'surface' });
  const placeId = useWatch({ control, name: 'placeId' });
  const placeVersion = useWatch({ control, name: 'placeVersion' });
  const memoryUsagePercentage = useWatch({ control, name: 'memoryUsagePercentage' });
  const sessionDurationMinutes = useWatch({ control, name: 'sessionDurationMinutes' });
  const memoryCapacityMegabytes = useWatch({ control, name: 'memoryCapacityMegabytes' });
  const serverUptimeMinutes = useWatch({ control, name: 'serverUptimeMinutes' });
  const savedDurationSeconds = useWatch({ control, name: 'savedDurationSeconds' });
  const clientFrameRate = useWatch({ control, name: 'clientFrameRate' });
  const serverFrameRate = useWatch({ control, name: 'serverFrameRate' });
  const latestPlaceVersion = (places[placeId]?.versions ?? []).reduce<number | undefined>(
    (latest, version) => {
      if (!Number.isInteger(version)) {
        return latest;
      }
      return latest === undefined || version > latest ? version : latest;
    },
    undefined,
  );
  const isClient = surface === DataCaptureSurface.Client;
  const hasPlace = placeId !== '';
  const showPlaceVersionError = !isOptionalPositiveWholeNumber(placeVersion);
  const showMemoryUsageError = !isOptionalPercentageRange(memoryUsagePercentage);
  // Only the fields shown for the chosen surface count. The others are not saved.
  // A duration is checked as the seconds that would be saved. A bound left as it was opened keeps
  // its exact saved seconds, which can show as a tenth of a minute more than a creator can type.
  const showSessionDurationError =
    isClient &&
    !isOptionalUInt32Range(
      secondsRangeToSave(sessionDurationMinutes, savedDurationSeconds.sessionDuration) ?? {},
    );
  const showMemoryCapacityError = isClient && !isOptionalUInt32Range(memoryCapacityMegabytes);
  const showServerUptimeError =
    !isClient &&
    !isOptionalUInt32Range(
      secondsRangeToSave(serverUptimeMinutes, savedDurationSeconds.serverUptime) ?? {},
    );
  const showFrameRateError = !isOptionalUInt32Range(isClient ? clientFrameRate : serverFrameRate);
  const hasTargetingError =
    showPlaceVersionError ||
    showMemoryUsageError ||
    showSessionDurationError ||
    showMemoryCapacityError ||
    showServerUptimeError ||
    showFrameRateError;
  const placeVersionLabel = translate(
    translationKey('Label.Dimension.PlaceVersion', TranslationNamespace.Analytics),
  );
  const placeVersionHelper =
    latestPlaceVersion === undefined
      ? undefined
      : tPendingTranslation(
          'The current latest version for selected place is {latestVersionNum}',
          'Helper shown under the place version field after a place is selected. {latestVersionNum} is the highest version number returned for that place.',
          translationKey(
            'Description.DataCapture.LatestPlaceVersion',
            TranslationNamespace.Analytics,
          ),
          { latestVersionNum: String(latestPlaceVersion) },
        );
  const placeVersionError = tPendingTranslation(
    'Enter a whole number of 0 or more.',
    'Validation message when a data capture place version is not a whole number of 0 or more.',
    translationKey('Error.DataCapture.PlaceVersion', TranslationNamespace.Analytics),
  );
  const minutesSuffix = translate(
    translationKey('Label.MinsSuffix', TranslationNamespace.Analytics),
  );
  const megabytesSuffix = translate(
    translationKey('Label.MegabytesSuffix', TranslationNamespace.Analytics),
  );
  const minPlaceholder = translate(
    translationKey('Label.Dimension.AggregationType.Min', TranslationNamespace.Analytics),
  );
  const maxPlaceholder = translate(
    translationKey('Label.Dimension.AggregationType.Max', TranslationNamespace.Analytics),
  );
  const sessionDurationLabel = translate(
    translationKey(
      'Label.ClientSessionBrowserSessionDuration',
      TranslationNamespace.ServerManagement,
    ),
  );
  const memoryCapacityLabel = translate(
    translationKey('Label.MemoryCapacity', TranslationNamespace.ServerManagement),
  );
  const numberRangeError = (min: number, max: number): string => {
    return tPendingTranslation(
      'Enter a number from {min} to {max}.',
      'Validation message when a number is outside its allowed range. {min} and {max} are the smallest and largest allowed values, already formatted.',
      translationKey('Error.NumberOutOfRange', TranslationNamespace.Analytics),
      { min: formatBound(min), max: formatBound(max) },
    );
  };
  const memoryUsageError = numberRangeError(
    MIN_MEMORY_USAGE_PERCENTAGE,
    MAX_MEMORY_USAGE_PERCENTAGE,
  );
  const memoryUsageLabel = tPendingTranslation(
    'Memory usage',
    'Label for the minimum and maximum memory usage.',
    translationKey('Label.DataCapture.MemoryUsage', TranslationNamespace.Analytics),
  );
  const clientFrameRateLabel = translate(
    translationKey('Title.ClientFps', TranslationNamespace.Analytics),
  );
  const serverFrameRateLabel = translate(
    translationKey('Label.Metric.ServerFrameRate', TranslationNamespace.Analytics),
  );
  const serverUptimeLabel = tPendingTranslation(
    'Server up time',
    'Label for the minimum and maximum server up time, in minutes.',
    translationKey('Label.DataCapture.ServerUptime', TranslationNamespace.Analytics),
  );
  const highMemorySignalLabel = tPendingTranslation(
    'High memory signal',
    'Toggle for whether a server data capture targets the high memory signal.',
    translationKey('Label.DataCapture.HighMemorySignal', TranslationNamespace.Analytics),
  );

  return (
    <div className='flex flex-col gap-large'>
      {/* A disabled fieldset blocks every control inside it, so an edit made during the save can't be lost. */}
      <fieldset
        disabled={isSaving}
        className='flex flex-col gap-large margin-none padding-none stroke-none [min-inline-size:auto]'>
        <Controller
          name='placeId'
          control={control}
          render={({ field, fieldState }) => (
            <DataCapturePlaceSelect
              universeId={universeId}
              value={field.value}
              error={fieldState.error?.message}
              onChange={(nextPlaceId) => {
                const placeChanged = nextPlaceId !== field.value;
                field.onChange(nextPlaceId);
                clearErrors('placeId');
                // A version belongs to one place, so it can't carry over to another place.
                if (placeChanged) {
                  setValue('placeVersion', '');
                  clearErrors('placeVersion');
                }
              }}
            />
          )}
        />
        <Controller
          name='placeVersion'
          control={control}
          render={({ field, fieldState }) => (
            <DataCaptureIntegerField
              label={placeVersionLabel}
              value={field.value}
              isDisabled={!hasPlace}
              error={showPlaceVersionError ? placeVersionError : fieldState.error?.message}
              helperText={placeVersionHelper}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearErrors('placeVersion');
              }}
            />
          )}
        />
        {isClient ? (
          <>
            <Controller
              name='platform'
              control={control}
              render={({ field, fieldState }) => (
                <DataCaptureSelectField
                  multiple
                  label={platformOptions.label}
                  value={field.value}
                  options={platformOptions.options}
                  error={fieldState.error?.message}
                  onChange={(nextValue) => {
                    field.onChange(nextValue);
                    clearErrors('platform');
                  }}
                />
              )}
            />
            <Controller
              name='operatingSystem'
              control={control}
              render={({ field, fieldState }) => (
                <DataCaptureSelectField
                  multiple
                  label={operatingSystemOptions.label}
                  value={field.value}
                  options={operatingSystemOptions.options}
                  error={fieldState.error?.message}
                  onChange={(nextValue) => {
                    field.onChange(nextValue);
                    clearErrors('operatingSystem');
                  }}
                />
              )}
            />
            <Controller
              name='sessionDurationMinutes'
              control={control}
              render={({ field, fieldState }) => (
                <NumericRangeField
                  {...dataCaptureNumericRangeFieldProps}
                  label={sessionDurationLabel}
                  maxDecimalPlaces={1}
                  unitSuffix={minutesSuffix}
                  minPlaceholder={minPlaceholder}
                  maxPlaceholder={maxPlaceholder}
                  value={field.value}
                  error={
                    showSessionDurationError
                      ? numberRangeError(0, MAX_DURATION_MINUTES)
                      : fieldState.error?.message
                  }
                  onChange={(nextValue) => {
                    field.onChange(nextValue);
                    clearErrors('sessionDurationMinutes');
                  }}
                />
              )}
            />
            <Controller
              name='memoryCapacityMegabytes'
              control={control}
              render={({ field, fieldState }) => (
                <NumericRangeField
                  {...dataCaptureNumericRangeFieldProps}
                  label={memoryCapacityLabel}
                  maxDecimalPlaces={0}
                  unitSuffix={megabytesSuffix}
                  minPlaceholder={minPlaceholder}
                  maxPlaceholder={maxPlaceholder}
                  value={field.value}
                  error={
                    showMemoryCapacityError
                      ? numberRangeError(0, MAX_UINT32_BOUND)
                      : fieldState.error?.message
                  }
                  onChange={(nextValue) => {
                    field.onChange(nextValue);
                    clearErrors('memoryCapacityMegabytes');
                  }}
                />
              )}
            />
          </>
        ) : (
          <Controller
            name='serverUptimeMinutes'
            control={control}
            render={({ field, fieldState }) => (
              <NumericRangeField
                {...dataCaptureNumericRangeFieldProps}
                label={serverUptimeLabel}
                maxDecimalPlaces={1}
                unitSuffix={minutesSuffix}
                minPlaceholder={minPlaceholder}
                maxPlaceholder={maxPlaceholder}
                value={field.value}
                error={
                  showServerUptimeError
                    ? numberRangeError(0, MAX_DURATION_MINUTES)
                    : fieldState.error?.message
                }
                onChange={(nextValue) => {
                  field.onChange(nextValue);
                  clearErrors('serverUptimeMinutes');
                }}
              />
            )}
          />
        )}
        <Controller
          name='memoryUsagePercentage'
          control={control}
          render={({ field, fieldState }) => (
            <NumericRangeField
              {...dataCaptureNumericRangeFieldProps}
              label={memoryUsageLabel}
              unitSuffix='%'
              minPlaceholder={minPlaceholder}
              maxPlaceholder={maxPlaceholder}
              value={field.value}
              error={showMemoryUsageError ? memoryUsageError : fieldState.error?.message}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearErrors('memoryUsagePercentage');
              }}
            />
          )}
        />
        {isClient ? (
          <Controller
            name='clientFrameRate'
            control={control}
            render={({ field, fieldState }) => (
              <NumericRangeField
                {...dataCaptureNumericRangeFieldProps}
                label={clientFrameRateLabel}
                maxDecimalPlaces={0}
                minPlaceholder={minPlaceholder}
                maxPlaceholder={maxPlaceholder}
                value={field.value}
                error={
                  showFrameRateError
                    ? numberRangeError(0, MAX_UINT32_BOUND)
                    : fieldState.error?.message
                }
                onChange={(nextValue) => {
                  field.onChange(nextValue);
                  clearErrors('clientFrameRate');
                }}
              />
            )}
          />
        ) : (
          <Controller
            name='serverFrameRate'
            control={control}
            render={({ field, fieldState }) => (
              <NumericRangeField
                {...dataCaptureNumericRangeFieldProps}
                label={serverFrameRateLabel}
                maxDecimalPlaces={0}
                minPlaceholder={minPlaceholder}
                maxPlaceholder={maxPlaceholder}
                value={field.value}
                error={
                  showFrameRateError
                    ? numberRangeError(0, MAX_UINT32_BOUND)
                    : fieldState.error?.message
                }
                onChange={(nextValue) => {
                  field.onChange(nextValue);
                  clearErrors('serverFrameRate');
                }}
              />
            )}
          />
        )}
        {surface === DataCaptureSurface.Server ? (
          <Controller
            name='highMemorySignal'
            control={control}
            render={({ field, fieldState }) => (
              <div className='flex flex-col gap-xsmall'>
                <Toggle
                  size='Medium'
                  placement='Start'
                  label={highMemorySignalLabel}
                  isChecked={field.value}
                  onCheckedChange={(isChecked) => {
                    field.onChange(isChecked);
                    clearErrors('highMemorySignal');
                  }}
                />
                {fieldState.error?.message === undefined ? null : (
                  <span className='text-body-small content-system-alert' role='alert'>
                    {fieldState.error.message}
                  </span>
                )}
              </div>
            )}
          />
        ) : null}
      </fieldset>
      <DataCaptureActionBar actionBarContainer={actionBarContainer} error={submitError}>
        <Button
          variant='Emphasis'
          size='Medium'
          type='button'
          isDisabled={hasTargetingError}
          isLoading={isSaving}
          onClick={onNext}>
          {nextLabel}
        </Button>
        <Button
          variant='Standard'
          type='button'
          size='Medium'
          isDisabled={isSaving}
          onClick={onBack}>
          {backLabel}
        </Button>
      </DataCaptureActionBar>
    </div>
  );
};

export default DataCaptureTargetingStep;
