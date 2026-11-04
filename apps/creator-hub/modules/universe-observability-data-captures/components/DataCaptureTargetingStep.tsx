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
  DataCaptureSurface,
  type DataCaptureRequestFormValues,
} from '../types/dataCaptureRequestFormValues';
import {
  isOptionalPercentageRange,
  isOptionalPositiveWholeNumber,
} from '../utils/dataCaptureFormValidation';
import DataCaptureActionBar from './DataCaptureActionBar';
import DataCaptureIntegerField from './DataCaptureIntegerField';
import DataCapturePlaceSelect from './DataCapturePlaceSelect';
import DataCaptureSelectField from './DataCaptureSelectField';

const dataCaptureNumericRangeFieldProps = {
  size: 'Medium',
  swapInvertedBoundsOnBlur: true,
} as const;

type DataCaptureTargetingStepProps = {
  universeId: number;
  actionBarContainer: HTMLElement | null;
  nextLabel: string;
  backLabel: string;
  onNext: () => void;
  onBack: () => void;
};

const DataCaptureTargetingStep: FC<DataCaptureTargetingStepProps> = ({
  universeId,
  actionBarContainer,
  nextLabel,
  backLabel,
  onNext,
  onBack,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { control, setValue } = useFormContext<DataCaptureRequestFormValues>();
  const platformOptions = useObservabilityDimensionOptions(RAQIV2Dimension.Platform);
  const operatingSystemOptions = useObservabilityDimensionOptions(RAQIV2Dimension.OperatingSystem);
  const { places } = useObservabilityPlaceOptions(universeId > 0 ? universeId : undefined);
  const surface = useWatch({ control, name: 'surface' });
  const placeId = useWatch({ control, name: 'placeId' });
  const placeVersion = useWatch({ control, name: 'placeVersion' });
  const memoryUsagePercentage = useWatch({ control, name: 'memoryUsagePercentage' });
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
  const memoryUsageError = tPendingTranslation(
    'Enter a number from 0 to 100.',
    'Validation message when a data capture memory usage percentage is outside 0 to 100.',
    translationKey('Error.DataCapture.MemoryUsagePercentage', TranslationNamespace.Analytics),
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
      <Controller
        name='placeId'
        control={control}
        render={({ field }) => (
          <DataCapturePlaceSelect
            universeId={universeId}
            value={field.value}
            onChange={(nextPlaceId) => {
              field.onChange(nextPlaceId);
              if (nextPlaceId === '') {
                setValue('placeVersion', '');
              }
            }}
          />
        )}
      />
      <Controller
        name='placeVersion'
        control={control}
        render={({ field }) => (
          <DataCaptureIntegerField
            label={placeVersionLabel}
            value={field.value}
            isDisabled={!hasPlace}
            error={showPlaceVersionError ? placeVersionError : undefined}
            helperText={placeVersionHelper}
            onChange={field.onChange}
          />
        )}
      />
      {isClient ? (
        <>
          <Controller
            name='platform'
            control={control}
            render={({ field }) => (
              <DataCaptureSelectField
                multiple
                label={platformOptions.label}
                value={field.value}
                options={platformOptions.options}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            name='operatingSystem'
            control={control}
            render={({ field }) => (
              <DataCaptureSelectField
                multiple
                label={operatingSystemOptions.label}
                value={field.value}
                options={operatingSystemOptions.options}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            name='sessionDurationMinutes'
            control={control}
            render={({ field }) => (
              <NumericRangeField
                {...dataCaptureNumericRangeFieldProps}
                label={sessionDurationLabel}
                maxDecimalPlaces={1}
                unitSuffix={minutesSuffix}
                minPlaceholder={minPlaceholder}
                maxPlaceholder={maxPlaceholder}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            name='memoryCapacityMegabytes'
            control={control}
            render={({ field }) => (
              <NumericRangeField
                {...dataCaptureNumericRangeFieldProps}
                label={memoryCapacityLabel}
                maxDecimalPlaces={0}
                unitSuffix={megabytesSuffix}
                minPlaceholder={minPlaceholder}
                maxPlaceholder={maxPlaceholder}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </>
      ) : (
        <Controller
          name='serverUptimeMinutes'
          control={control}
          render={({ field }) => (
            <NumericRangeField
              {...dataCaptureNumericRangeFieldProps}
              label={serverUptimeLabel}
              maxDecimalPlaces={1}
              unitSuffix={minutesSuffix}
              minPlaceholder={minPlaceholder}
              maxPlaceholder={maxPlaceholder}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      )}
      <Controller
        name='memoryUsagePercentage'
        control={control}
        render={({ field }) => (
          <NumericRangeField
            {...dataCaptureNumericRangeFieldProps}
            label={memoryUsageLabel}
            unitSuffix='%'
            minPlaceholder={minPlaceholder}
            maxPlaceholder={maxPlaceholder}
            value={field.value}
            error={showMemoryUsageError ? memoryUsageError : undefined}
            onChange={field.onChange}
          />
        )}
      />
      {isClient ? (
        <Controller
          name='clientFrameRate'
          control={control}
          render={({ field }) => (
            <NumericRangeField
              {...dataCaptureNumericRangeFieldProps}
              label={clientFrameRateLabel}
              maxDecimalPlaces={0}
              minPlaceholder={minPlaceholder}
              maxPlaceholder={maxPlaceholder}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      ) : (
        <Controller
          name='serverFrameRate'
          control={control}
          render={({ field }) => (
            <NumericRangeField
              {...dataCaptureNumericRangeFieldProps}
              label={serverFrameRateLabel}
              maxDecimalPlaces={0}
              minPlaceholder={minPlaceholder}
              maxPlaceholder={maxPlaceholder}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      )}
      {surface === DataCaptureSurface.Server ? (
        <Controller
          name='highMemorySignal'
          control={control}
          render={({ field }) => (
            <Toggle
              size='Medium'
              placement='Start'
              label={highMemorySignalLabel}
              isChecked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      ) : null}
      <DataCaptureActionBar actionBarContainer={actionBarContainer}>
        <Button
          variant='Emphasis'
          size='Medium'
          type='button'
          isDisabled={showPlaceVersionError || showMemoryUsageError}
          onClick={onNext}>
          {nextLabel}
        </Button>
        <Button variant='Standard' type='button' size='Medium' onClick={onBack}>
          {backLabel}
        </Button>
      </DataCaptureActionBar>
    </div>
  );
};

export default DataCaptureTargetingStep;
