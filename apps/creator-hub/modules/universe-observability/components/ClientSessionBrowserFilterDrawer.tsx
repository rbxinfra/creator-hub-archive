import type { FC, ReactNode } from 'react';
import { useCallback, useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, FormProvider, useForm } from 'react-hook-form';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Toggle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  isComboboxTypeaheadListboxTarget,
  isOpenComboboxTypeaheadTarget,
} from '@modules/charts-generic/components/ComboboxTypeahead';
import TriggerSheet from '@modules/charts-generic/components/TriggerSheet/TriggerSheet';
import type { TriggerSheetAction } from '@modules/charts-generic/components/TriggerSheet/TriggerSheet';
import RAQIV2ClientProvider from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useSessionBrowserFilterLabels from '../hooks/useSessionBrowserFilterLabels';
import {
  DEFAULT_SESSION_FILTER_FORM_VALUES,
  SessionFilterFormSchema,
  type SessionFilters,
} from '../types/Filters';
import ClientSessionBrowserDynamicRaqiFilterField from './ClientSessionBrowserDynamicRaqiFilterField';
import ClientSessionBrowserNumericRangeField from './ClientSessionBrowserNumericRangeField';
import ClientSessionBrowserPlaceFilterFields from './ClientSessionBrowserPlaceFilterFields';
import ClientSessionBrowserRaqiEnumFilterField from './ClientSessionBrowserRaqiEnumFilterField';

export type ClientSessionBrowserFilterDrawerProps = {
  readonly filters: SessionFilters;
  readonly universeId: number;
  readonly onApply: (formValues: SessionFilters) => void;
};

const FILTER_SECTION_OPEN_STATE_STORAGE_KEY =
  'creator-hub:client-session-browser-filter-section-open-state';
const FILTER_SECTION_ID = {
  metric: 'metric',
  device: 'device',
  sessionActivity: 'sessionActivity',
} as const;

type FilterSectionId = (typeof FILTER_SECTION_ID)[keyof typeof FILTER_SECTION_ID];
type FilterSectionOpenState = Partial<Record<FilterSectionId, boolean>>;

const isOpenFilterPopupTarget = (target: EventTarget | null): boolean =>
  isOpenComboboxTypeaheadTarget(target) ||
  (target instanceof Element &&
    (target.matches('[aria-haspopup="listbox"][aria-expanded="true"]') ||
      target.closest('[role="listbox"]') !== null));

type PersistedFilterSectionProps = {
  readonly children: ReactNode;
  readonly isOpen: boolean;
  readonly label: ReactNode;
  readonly onOpenChange: (sectionId: FilterSectionId, isOpen: boolean) => void;
  readonly sectionId: FilterSectionId;
};

const PersistedFilterSection: FC<PersistedFilterSectionProps> = ({
  children,
  isOpen,
  label,
  onOpenChange,
  sectionId,
}) => {
  const handleOpenChange = useCallback(
    (nextIsOpen: boolean) => {
      onOpenChange(sectionId, nextIsOpen);
    },
    [onOpenChange, sectionId],
  );

  return (
    <AccordionItem isOpen={isOpen} onOpenChange={handleOpenChange}>
      <AccordionItemTrigger>{label}</AccordionItemTrigger>
      <AccordionItemContent className='flex flex-col gap-large width-full'>
        {children}
      </AccordionItemContent>
    </AccordionItem>
  );
};

const ClientSessionBrowserFilterDrawer: FC<ClientSessionBrowserFilterDrawerProps> = ({
  filters,
  universeId,
  onApply,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    funnelEventsLabel,
    customEventsLabel,
    hasPlayerSupportRequestLabel,
    hasSessionLogLabel,
    deviceRamLabel,
    durationLabel,
    minFpsLabel,
    usedMemoryLabel,
  } = useSessionBrowserFilterLabels();
  const filterByLabel = translate(
    translationKey('Action.FilterBy', TranslationNamespace.Analytics),
  );
  const applyLabel = translate(translationKey('Action.Apply', TranslationNamespace.Controls));
  const cancelLabel = translate(translationKey('Action.Cancel', TranslationNamespace.Controls));
  const closeLabel = translate(translationKey('Action.Close', TranslationNamespace.Controls));
  const resetLabel = translate(translationKey('Action.Reset', TranslationNamespace.Controls));
  const metricLabel = translate(translationKey('Label.Metric', TranslationNamespace.Analytics));
  const deviceLabel = translate(translationKey('Label.Device', TranslationNamespace.Analytics));
  const sessionActivityLabel = tPendingTranslation(
    'Session activity',
    'Filter group for duration, FPS, and memory usage.',
    translationKey('Label.SessionActivity', TranslationNamespace.ServerManagement),
  );
  const funnelEventsSearchPlaceholder = tPendingTranslation(
    'Search funnel events',
    'Placeholder for the searchable funnel event filter in the filter drawer.',
    translationKey('Placeholder.SearchFunnelEvents', TranslationNamespace.ServerManagement),
  );
  const customEventsSearchPlaceholder = tPendingTranslation(
    'Search custom events',
    'Placeholder for the searchable custom event filter in the filter drawer.',
    translationKey('Placeholder.SearchCustomEvents', TranslationNamespace.ServerManagement),
  );
  const funnelEventsLoadErrorLabel = tPendingTranslation(
    'Could not load funnel events, please try again later.',
    'Error shown when funnel event options fail to load in the filter drawer.',
    translationKey('Description.SessionFunnelEventsLoadFailed', TranslationNamespace.Analytics),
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

  const form = useForm({
    defaultValues: DEFAULT_SESSION_FILTER_FORM_VALUES,
    resolver: zodResolver(SessionFilterFormSchema),
  });
  const { reset, handleSubmit, control } = form;
  const [filterSectionOpenState, setFilterSectionOpenState] =
    useLocalStorage<FilterSectionOpenState>(FILTER_SECTION_OPEN_STATE_STORAGE_KEY, {});

  const handleFilterSectionOpenChange = useCallback(
    (sectionId: FilterSectionId, isOpen: boolean) => {
      setFilterSectionOpenState((previousState) => ({
        ...previousState,
        [sectionId]: isOpen,
      }));
    },
    [setFilterSectionOpenState],
  );

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        reset({
          ...DEFAULT_SESSION_FILTER_FORM_VALUES,
          ...SessionFilterFormSchema.parse(filters),
        });
      }
    },
    [filters, reset],
  );

  const handleApply = useCallback(() => {
    void handleSubmit((formValues) => {
      onApply(
        SessionFilterFormSchema.parse({
          ...formValues,
          exitReasons: filters.exitReasons,
        }),
      );
    })();
  }, [filters.exitReasons, handleSubmit, onApply]);

  const handleReset = useCallback(() => {
    reset({
      ...DEFAULT_SESSION_FILTER_FORM_VALUES,
      exitReasons: filters.exitReasons ?? [],
    });
  }, [filters.exitReasons, reset]);

  const actions = useMemo<readonly TriggerSheetAction[]>(
    () => [
      { label: applyLabel, variant: 'Emphasis', onClick: handleApply },
      { label: cancelLabel, variant: 'Standard' },
      { label: resetLabel, variant: 'Utility', onClick: handleReset, closesSheet: false },
    ],
    [applyLabel, cancelLabel, handleApply, handleReset, resetLabel],
  );

  return (
    <RAQIV2ClientProvider>
      <FormProvider {...form}>
        <TriggerSheet
          buttonLabel={filterByLabel}
          closeLabel={closeLabel}
          title={filterByLabel}
          actions={actions}
          buttonIcon='icon-filled-three-bars-horizontal-narrowing'
          shouldPreventOutsideDismiss={isComboboxTypeaheadListboxTarget}
          shouldPreventEscapeDismiss={isOpenFilterPopupTarget}
          isForm
          onOpenChange={handleOpenChange}>
          <Accordion size='Medium' hasDivider>
            <PersistedFilterSection
              sectionId={FILTER_SECTION_ID.metric}
              label={metricLabel}
              isOpen={filterSectionOpenState[FILTER_SECTION_ID.metric] ?? true}
              onOpenChange={handleFilterSectionOpenChange}>
              <ClientSessionBrowserPlaceFilterFields universeId={universeId} />
              <ClientSessionBrowserDynamicRaqiFilterField
                name='funnelTags'
                universeId={universeId}
                label={funnelEventsLabel}
                searchPlaceholder={funnelEventsSearchPlaceholder}
                noValuesAvailableLabel={noValuesAvailableLabel}
                loadErrorLabel={funnelEventsLoadErrorLabel}
              />
              <ClientSessionBrowserDynamicRaqiFilterField
                name='customTags'
                universeId={universeId}
                label={customEventsLabel}
                searchPlaceholder={customEventsSearchPlaceholder}
                noValuesAvailableLabel={noValuesAvailableLabel}
                loadErrorLabel={customEventsLoadErrorLabel}
              />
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
            </PersistedFilterSection>
            <PersistedFilterSection
              sectionId={FILTER_SECTION_ID.device}
              label={deviceLabel}
              isOpen={filterSectionOpenState[FILTER_SECTION_ID.device] ?? true}
              onOpenChange={handleFilterSectionOpenChange}>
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
              label={sessionActivityLabel}
              isOpen={filterSectionOpenState[FILTER_SECTION_ID.sessionActivity] ?? true}
              onOpenChange={handleFilterSectionOpenChange}>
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
            </PersistedFilterSection>
          </Accordion>
        </TriggerSheet>
      </FormProvider>
    </RAQIV2ClientProvider>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionBrowserFilterDrawer, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.ServerManagement,
]);
