import type { FC } from 'react';
import { useCallback } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFormContext } from 'react-hook-form';
import { Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import RAQIV2ClientProvider from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useSessionBrowserFilterLabels from '../hooks/useSessionBrowserFilterLabels';
import {
  DEFAULT_SESSION_FILTER_FORM_VALUES,
  SessionFilterFormSchema,
  type SessionFilterFormValues,
  type SessionFilters,
} from '../types/Filters';
import ClientSessionBrowserDataAvailabilityFilterField from './ClientSessionBrowserDataAvailabilityFilterField';
import ClientSessionBrowserDynamicRaqiFilterField from './ClientSessionBrowserDynamicRaqiFilterField';
import ClientSessionBrowserFunnelFilterFields from './ClientSessionBrowserFunnelFilterFields';
import ClientSessionBrowserNumericRangeField from './ClientSessionBrowserNumericRangeField';
import ClientSessionBrowserPlaceFilterFields from './ClientSessionBrowserPlaceFilterFields';
import ClientSessionBrowserRaqiEnumFilterField from './ClientSessionBrowserRaqiEnumFilterField';
import FilterDrawer from './FilterDrawer';
import { PersistedFilterSection } from './PersistedFilterSection';

export type ClientSessionBrowserFilterDrawerProps = {
  readonly filters: SessionFilters;
  readonly universeId: number;
  /** Replaces the session log and player support toggles with the data availability field. */
  readonly isDataAvailabilityEnabled?: boolean;
  readonly onApply: (formValues: SessionFilters) => void;
};

const FILTER_SECTION_OPEN_STATE_STORAGE_KEY =
  'creator-hub:client-session-browser-filter-section-open-state';
const FILTER_SECTION_ID = {
  metric: 'metric',
  device: 'device',
  sessionActivity: 'sessionActivity',
} as const;
const filterFormResolver = zodResolver(SessionFilterFormSchema);

type SessionBrowserFilterFieldsProps = {
  readonly universeId: number;
  readonly isDataAvailabilityEnabled: boolean;
};

const SessionBrowserFilterFields: FC<SessionBrowserFilterFieldsProps> = ({
  universeId,
  isDataAvailabilityEnabled,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { control } = useFormContext<SessionFilterFormValues, unknown, SessionFilters>();
  const {
    customEventsLabel,
    deviceRamLabel,
    durationLabel,
    hasPlayerSupportRequestLabel,
    hasSessionLogLabel,
    minFpsLabel,
    usedMemoryLabel,
  } = useSessionBrowserFilterLabels();
  const metricLabel = translate(translationKey('Label.Metric', TranslationNamespace.Analytics));
  const deviceLabel = translate(translationKey('Label.Device', TranslationNamespace.Analytics));
  const sessionActivityLabel = tPendingTranslation(
    'Session activity',
    'Filter group for duration, FPS, and memory usage.',
    translationKey('Label.SessionActivity', TranslationNamespace.ServerManagement),
  );
  const customEventsSearchPlaceholder = tPendingTranslation(
    'Search custom events',
    'Placeholder for the searchable custom event filter in the filter drawer.',
    translationKey('Placeholder.SearchCustomEvents', TranslationNamespace.ServerManagement),
  );
  const customEventsLoadErrorLabel = tPendingTranslation(
    'Could not load custom events, please try again later.',
    'Error shown when custom event options fail to load in the filter drawer.',
    translationKey('Description.SessionCustomEventsLoadFailed', TranslationNamespace.Analytics),
  );
  const noValuesAvailableLabel = translate(
    translationKey('Label.NoValuesAvailable', TranslationNamespace.Analytics),
  );
  const minPlaceholder = translate(
    translationKey('Label.Dimension.AggregationType.Min', TranslationNamespace.Analytics),
  );
  const maxPlaceholder = translate(
    translationKey('Label.Dimension.AggregationType.Max', TranslationNamespace.Analytics),
  );
  const minutesSuffix = translate(
    translationKey('Label.MinsSuffix', TranslationNamespace.Analytics),
  );
  const megabytesSuffix = translate(
    translationKey('Label.MegabytesSuffix', TranslationNamespace.Analytics),
  );
  const rangeFieldPlaceholders = {
    minPlaceholder,
    maxPlaceholder,
  };

  return (
    <>
      <PersistedFilterSection sectionId={FILTER_SECTION_ID.metric} label={metricLabel}>
        <ClientSessionBrowserPlaceFilterFields universeId={universeId} />
        <ClientSessionBrowserFunnelFilterFields universeId={universeId} />
        <ClientSessionBrowserDynamicRaqiFilterField
          name='customEventNames'
          universeId={universeId}
          label={customEventsLabel}
          searchPlaceholder={customEventsSearchPlaceholder}
          noValuesAvailableLabel={noValuesAvailableLabel}
          loadErrorLabel={customEventsLoadErrorLabel}
        />
        {!isDataAvailabilityEnabled && (
          <>
            <Controller
              name='hasPlayerSupportRequest'
              control={control}
              render={({ field }) => (
                <Toggle
                  size='Medium'
                  placement='Start'
                  label={hasPlayerSupportRequestLabel}
                  isChecked={field.value === true}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <Controller
              name='hasSessionLog'
              control={control}
              render={({ field }) => (
                <Toggle
                  size='Medium'
                  placement='Start'
                  label={hasSessionLogLabel}
                  isChecked={field.value === true}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </>
        )}
      </PersistedFilterSection>
      <PersistedFilterSection sectionId={FILTER_SECTION_ID.device} label={deviceLabel}>
        <ClientSessionBrowserRaqiEnumFilterField name='platforms' />
        <ClientSessionBrowserRaqiEnumFilterField name='operatingSystems' />
        <ClientSessionBrowserNumericRangeField
          name='clientDeviceRamMegabytes'
          label={deviceRamLabel}
          unitSuffix={megabytesSuffix}
          {...rangeFieldPlaceholders}
        />
      </PersistedFilterSection>
      <PersistedFilterSection
        sectionId={FILTER_SECTION_ID.sessionActivity}
        label={sessionActivityLabel}>
        <ClientSessionBrowserNumericRangeField
          name='durationMinutes'
          label={durationLabel}
          unitSuffix={minutesSuffix}
          {...rangeFieldPlaceholders}
        />
        <ClientSessionBrowserNumericRangeField
          name='minFps'
          label={minFpsLabel}
          {...rangeFieldPlaceholders}
        />
        <ClientSessionBrowserNumericRangeField
          name='clientUsedMemoryMegabytes'
          label={usedMemoryLabel}
          unitSuffix={megabytesSuffix}
          {...rangeFieldPlaceholders}
        />
        {isDataAvailabilityEnabled && <ClientSessionBrowserDataAvailabilityFilterField />}
      </PersistedFilterSection>
    </>
  );
};

const ClientSessionBrowserFilterDrawer: FC<ClientSessionBrowserFilterDrawerProps> = ({
  filters,
  universeId,
  isDataAvailabilityEnabled = false,
  onApply,
}) => {
  const getOpenValues = useCallback(
    () => ({
      ...DEFAULT_SESSION_FILTER_FORM_VALUES,
      ...SessionFilterFormSchema.parse(filters),
    }),
    [filters],
  );

  const getResetValues = useCallback(() => {
    const sessionIds = filters.sessionIds ?? [];
    return {
      ...DEFAULT_SESSION_FILTER_FORM_VALUES,
      exitReasons: filters.exitReasons ?? [],
      sessionIds,
      // An ID list defaults to sessions with or without logs, even though the regular browser
      // defaults to sessions that have logs.
      hasSessionLog: sessionIds.length === 0,
    };
  }, [filters.exitReasons, filters.sessionIds]);

  const handleApply = useCallback(
    (formValues: SessionFilters) => {
      onApply(
        SessionFilterFormSchema.parse({
          ...formValues,
          exitReasons: filters.exitReasons,
        }),
      );
    },
    [filters.exitReasons, onApply],
  );

  return (
    <RAQIV2ClientProvider>
      <FilterDrawer
        defaultValues={DEFAULT_SESSION_FILTER_FORM_VALUES}
        resolver={filterFormResolver}
        storageKey={FILTER_SECTION_OPEN_STATE_STORAGE_KEY}
        getOpenValues={getOpenValues}
        getResetValues={getResetValues}
        onApply={handleApply}>
        <SessionBrowserFilterFields
          universeId={universeId}
          isDataAvailabilityEnabled={isDataAvailabilityEnabled}
        />
      </FilterDrawer>
    </RAQIV2ClientProvider>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionBrowserFilterDrawer, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.ServerManagement,
]);
