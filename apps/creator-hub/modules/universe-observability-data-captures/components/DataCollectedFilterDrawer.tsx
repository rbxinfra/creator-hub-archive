import type { FC } from 'react';
import { useCallback } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { Toggle } from '@rbx/foundation-ui';
import RAQIV2ClientProvider from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import FilterDrawer from '@modules/universe-observability/components/FilterDrawer';
import NumericRangeFilterField from '@modules/universe-observability/components/NumericRangeFilterField';
import { PersistedFilterSection } from '@modules/universe-observability/components/PersistedFilterSection';
import PlaceFilterFields from '@modules/universe-observability/components/PlaceFilterFields';
import RaqiEnumFilterField from '@modules/universe-observability/components/RaqiEnumFilterField';
import { OperatingSystem } from '@modules/universe-observability/types/OperatingSystem';
import { Platform } from '@modules/universe-observability/types/Platform';
import {
  getSessionBrowserOperatingSystemFilterOptions,
  getSessionBrowserPlatformFilterOptions,
} from '@modules/universe-observability/utils/sessionBrowserRaqiFilterOptions';
import useDataCollectedLabels from '../hooks/useDataCollectedLabels';
import {
  DataCollectedFilterFormSchema,
  DEFAULT_DATA_COLLECTED_FILTER_FORM_VALUES,
  dataCollectedFiltersToFormValues,
  type DataCollectedFilterFormValues,
  type DataCollectedFilters,
} from '../types/dataCaptureFilters';
import {
  DataCaptureSurface,
  type DataCaptureSurface as DataCaptureSurfaceValue,
} from '../types/dataCaptureRequestFormValues';
import {
  isOptionalDurationMinutesRange,
  isOptionalPercentageRange,
  isOptionalUInt32IntegerRange,
  MAX_DURATION_MINUTES,
  MAX_UINT32_BOUND,
} from '../utils/dataCaptureFormValidation';
import EngineVersionFilterField from './EngineVersionFilterField';
import ServerTypeFilterField from './ServerTypeFilterField';

const FILTER_SECTION_STORAGE_KEY = 'creator-hub:data-collected-filter-section-open-state';
const FILTER_SECTION_ID = {
  metadata: 'metadata',
  metric: 'metric',
} as const;
const INTEGER_DECIMAL_PLACES = 0 as const;
const PLATFORM_OPTIONS = getSessionBrowserPlatformFilterOptions();
const OPERATING_SYSTEM_OPTIONS = getSessionBrowserOperatingSystemFilterOptions();
const filterFormResolver = zodResolver(DataCollectedFilterFormSchema);

export type DataCollectedFilterDrawerProps = {
  readonly filters: DataCollectedFilters;
  readonly onApply: (filters: DataCollectedFilters) => void;
  readonly surface: DataCaptureSurfaceValue;
  readonly universeId: number;
};

type DataCollectedFilterFieldsProps = {
  readonly surface: DataCaptureSurfaceValue;
  readonly universeId: number;
};

const DataCollectedFilterFields: FC<DataCollectedFilterFieldsProps> = ({ surface, universeId }) => {
  const labels = useDataCollectedLabels();
  const { control } = useFormContext<
    DataCollectedFilterFormValues,
    unknown,
    DataCollectedFilters
  >();
  const memoryUsage = useWatch({ control, name: 'memoryUsagePercentage' });
  const memoryCapacity = useWatch({ control, name: 'memoryCapacityMb' });
  const sessionDuration = useWatch({ control, name: 'sessionDurationMinutes' });
  const uptime = useWatch({ control, name: 'uptimeMinutes' });
  const frameRate = useWatch({ control, name: 'aggFps' });
  const memoryUsageError = isOptionalPercentageRange(memoryUsage ?? {})
    ? undefined
    : labels.memoryUsageError;
  const memoryCapacityError = isOptionalUInt32IntegerRange(memoryCapacity ?? {})
    ? undefined
    : labels.numberRangeError(0, MAX_UINT32_BOUND);
  const sessionDurationError = isOptionalDurationMinutesRange(sessionDuration ?? {})
    ? undefined
    : labels.numberRangeError(0, MAX_DURATION_MINUTES);
  const uptimeError = isOptionalDurationMinutesRange(uptime ?? {})
    ? undefined
    : labels.numberRangeError(0, MAX_DURATION_MINUTES);
  const frameRateError = isOptionalUInt32IntegerRange(frameRate ?? {})
    ? undefined
    : labels.numberRangeError(0, MAX_UINT32_BOUND);
  const rangePlaceholders = {
    minPlaceholder: labels.minPlaceholder,
    maxPlaceholder: labels.maxPlaceholder,
  };
  const isClient = surface === DataCaptureSurface.Client;

  return (
    <>
      <PersistedFilterSection
        sectionId={FILTER_SECTION_ID.metadata}
        label={isClient ? labels.clientChip : labels.serverChip}>
        <PlaceFilterFields
          control={control}
          universeId={universeId}
          placeIdsName='placeIds'
          placeVersionsName='placeVersions'
        />
        {isClient ? null : <ServerTypeFilterField control={control} />}
        {isClient ? null : <EngineVersionFilterField control={control} universeId={universeId} />}
        {isClient ? (
          <>
            <RaqiEnumFilterField
              control={control}
              name='platforms'
              dimension={RAQIV2Dimension.Platform}
              allowedEnum={Platform}
              allowedValues={PLATFORM_OPTIONS.options}
              multiple={PLATFORM_OPTIONS.multiple}
            />
            <RaqiEnumFilterField
              control={control}
              name='operatingSystems'
              dimension={RAQIV2Dimension.OperatingSystem}
              allowedEnum={OperatingSystem}
              allowedValues={OPERATING_SYSTEM_OPTIONS.options}
              multiple={OPERATING_SYSTEM_OPTIONS.multiple}
            />
            <NumericRangeFilterField
              control={control}
              name='memoryCapacityMb'
              label={labels.memoryCapacity}
              unitSuffix={labels.megabytesSuffix}
              maxDecimalPlaces={INTEGER_DECIMAL_PLACES}
              error={memoryCapacityError}
              {...rangePlaceholders}
            />
            <NumericRangeFilterField
              control={control}
              name='sessionDurationMinutes'
              label={labels.sessionDuration}
              unitSuffix={labels.minutesSuffix}
              error={sessionDurationError}
              {...rangePlaceholders}
            />
          </>
        ) : (
          <>
            <NumericRangeFilterField
              control={control}
              name='uptimeMinutes'
              label={labels.serverUptime}
              unitSuffix={labels.minutesSuffix}
              error={uptimeError}
              {...rangePlaceholders}
            />
            <Controller
              name='targetingHighMemorySignal'
              control={control}
              render={({ field }) => (
                <Toggle
                  size='Medium'
                  placement='Start'
                  label={labels.highMemorySignal}
                  isChecked={field.value === true}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </>
        )}
      </PersistedFilterSection>
      <PersistedFilterSection sectionId={FILTER_SECTION_ID.metric} label={labels.metric}>
        <NumericRangeFilterField
          control={control}
          name='aggFps'
          label={labels.aggFps}
          maxDecimalPlaces={INTEGER_DECIMAL_PLACES}
          error={frameRateError}
          {...rangePlaceholders}
        />
        <NumericRangeFilterField
          control={control}
          name='memoryUsagePercentage'
          label={labels.memoryUsageAtCapture}
          unitSuffix={labels.percentSuffix}
          error={memoryUsageError}
          {...rangePlaceholders}
        />
      </PersistedFilterSection>
    </>
  );
};

const DataCollectedFilterDrawer: FC<DataCollectedFilterDrawerProps> = ({
  filters,
  onApply,
  surface,
  universeId,
}) => {
  const getOpenValues = useCallback(() => dataCollectedFiltersToFormValues(filters), [filters]);
  const getResetValues = useCallback(() => DEFAULT_DATA_COLLECTED_FILTER_FORM_VALUES, []);

  return (
    <RAQIV2ClientProvider>
      <FilterDrawer
        defaultValues={DEFAULT_DATA_COLLECTED_FILTER_FORM_VALUES}
        resolver={filterFormResolver}
        storageKey={FILTER_SECTION_STORAGE_KEY}
        getOpenValues={getOpenValues}
        getResetValues={getResetValues}
        onApply={onApply}>
        <DataCollectedFilterFields surface={surface} universeId={universeId} />
      </FilterDrawer>
    </RAQIV2ClientProvider>
  );
};

export default DataCollectedFilterDrawer;
