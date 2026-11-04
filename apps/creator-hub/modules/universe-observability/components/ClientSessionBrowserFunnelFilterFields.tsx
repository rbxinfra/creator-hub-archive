import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { useController } from 'react-hook-form';
import { RAQIV2Dimension, RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import {
  brandUntranslatableText,
  translationKey,
} from '@modules/analytics-translations/wrapperFunctions';
import FilterStringChoice, {
  BlankHandlingType,
} from '@modules/charts-generic/components/FilterStringChoice';
import getDimensionRenderer from '@modules/experience-analytics-shared/components/getDimensionRenderer';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useSessionBrowserFilterLabels from '../hooks/useSessionBrowserFilterLabels';
import useSessionBrowserRaqiDimensionValues from '../hooks/useSessionBrowserRaqiDimensionValues';
import useSessionFilterFormContext from '../hooks/useSessionFilterFormContext';

const EMPTY_SELECTED_OPTIONS: string[] = [];
const EMPTY_CONTEXT_METRICS: readonly TRAQIV2APIMetric[] = [];
const FUNNEL_NAME_CONTEXT_METRICS: readonly TRAQIV2APIMetric[] = [
  RAQIV2Metric.FunnelUserTotalCount,
];
const FUNNEL_STEP_CONTEXT_METRICS: readonly TRAQIV2APIMetric[] = [
  RAQIV2Metric.FunnelStepTotalCount,
];
const funnelStepRenderer = getDimensionRenderer(RAQIV2Dimension.FunnelStep);

const isPositiveIntegerStep = (value: string): boolean => {
  if (!/^\d+$/.test(value)) {
    return false;
  }
  const step = Number(value);
  return step > 0 && Number.isSafeInteger(step);
};

export type ClientSessionBrowserFunnelFilterFieldsProps = {
  readonly universeId: number;
};

const ClientSessionBrowserFunnelFilterFields: FC<ClientSessionBrowserFunnelFilterFieldsProps> = ({
  universeId,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { funnelEventsLabel, largestFunnelStepLabel } = useSessionBrowserFilterLabels();
  const { control } = useSessionFilterFormContext();
  const {
    field: { value: selectedFunnelName = '', onChange: onFunnelNameChange },
  } = useController({ control, name: 'funnelName' });
  const {
    field: { value: selectedLargestStep, onChange: onLargestStepChange },
  } = useController({ control, name: 'largestStep' });
  const {
    options: funnelNameOptions,
    isLoading: isFunnelNameLoading,
    isError: isFunnelNameError,
  } = useSessionBrowserRaqiDimensionValues(
    universeId,
    RAQIV2Dimension.FunnelName,
    FUNNEL_NAME_CONTEXT_METRICS,
    'dimensionConfig',
  );
  const funnelName = selectedFunnelName.trim();
  const hasSelectedFunnel = funnelName !== '';
  const funnelStepFilter = useMemo(
    () =>
      hasSelectedFunnel
        ? [{ dimension: RAQIV2Dimension.FunnelName, values: [funnelName] }]
        : undefined,
    [funnelName, hasSelectedFunnel],
  );
  const {
    options: funnelStepValues,
    displayValues: funnelStepDisplayValues,
    isLoading: isFunnelStepLoading,
    isError: isFunnelStepError,
  } = useSessionBrowserRaqiDimensionValues(
    universeId,
    RAQIV2Dimension.FunnelStep,
    hasSelectedFunnel ? FUNNEL_STEP_CONTEXT_METRICS : EMPTY_CONTEXT_METRICS,
    'dimensionConfig',
    funnelStepFilter,
  );
  const stepOptions = useMemo(
    () =>
      funnelStepValues
        .filter(isPositiveIntegerStep)
        .sort((left, right) => Number(left) - Number(right)),
    [funnelStepValues],
  );

  const selectOptionLabel = translate(
    translationKey(
      'ServerListTable.Filter.Dropdown.Placeholder',
      TranslationNamespace.ServerManagement,
    ),
  );
  const selectFunnelFirstLabel = tPendingTranslation(
    'Select a funnel first',
    'Tooltip shown when the largest funnel step filter is unavailable until a funnel is selected.',
    translationKey('Label.SelectFunnelFirst', TranslationNamespace.ServerManagement),
  );
  const noStepsAvailableLabel = translate(
    translationKey('Label.NoValuesAvailable', TranslationNamespace.Analytics),
  );
  const funnelNamesLoadErrorLabel = tPendingTranslation(
    'Could not load funnel events, please try again later.',
    'Error shown when funnel event options fail to load in the filter drawer.',
    translationKey('Description.SessionFunnelEventsLoadFailed', TranslationNamespace.Analytics),
  );
  const funnelStepsLoadErrorLabel = tPendingTranslation(
    'Could not load funnel steps, please try again later.',
    'Error shown when funnel step options fail to load in the filter drawer.',
    translationKey(
      'Description.SessionFunnelStepsLoadFailed',
      TranslationNamespace.ServerManagement,
    ),
  );

  const selectedFunnelOptions = useMemo(
    () => (selectedFunnelName === '' ? EMPTY_SELECTED_OPTIONS : [selectedFunnelName]),
    [selectedFunnelName],
  );
  const selectedStepOptions = useMemo(
    () => (selectedLargestStep == null ? EMPTY_SELECTED_OPTIONS : [String(selectedLargestStep)]),
    [selectedLargestStep],
  );
  const blankHandling = useMemo(
    () => ({ type: BlankHandlingType.Value as const, value: selectOptionLabel }),
    [selectOptionLabel],
  );

  const formatFunnelNameOption = useCallback(
    (option: string) => brandUntranslatableText(option),
    [],
  );
  const formatFunnelStepOption = useCallback(
    (option: string) =>
      funnelStepRenderer.getBreakdownValueName(
        { value: option, displayValue: funnelStepDisplayValues[option] },
        translationDependencies,
      ),
    [funnelStepDisplayValues, translationDependencies],
  );

  const handleFunnelNameChange = useCallback(
    (nextFunnelNames: string[]) => {
      const nextFunnelName = nextFunnelNames[0] ?? '';
      onFunnelNameChange(nextFunnelName);
      // A step number only means something inside the funnel it was chosen for.
      if (nextFunnelName !== selectedFunnelName && selectedLargestStep != null) {
        onLargestStepChange(null);
      }
    },
    [onFunnelNameChange, onLargestStepChange, selectedFunnelName, selectedLargestStep],
  );

  const handleLargestStepChange = useCallback(
    (nextSteps: string[]) => {
      const nextStep = nextSteps[0];
      onLargestStepChange(nextStep === undefined ? null : Number(nextStep));
    },
    [onLargestStepChange],
  );

  const stepDisabledTooltip = hasSelectedFunnel ? noStepsAvailableLabel : selectFunnelFirstLabel;
  const isStepOptionsLoading = hasSelectedFunnel && isFunnelStepLoading;
  const showStepLoadError = hasSelectedFunnel && isFunnelStepError && !isFunnelStepLoading;

  return (
    <div className='flex flex-col gap-small width-full'>
      <div className='min-width-0'>
        <FilterStringChoice
          size='small'
          label={funnelEventsLabel}
          isLoading={isFunnelNameLoading}
          selectedOptions={selectedFunnelOptions}
          options={funnelNameOptions}
          formatOption={formatFunnelNameOption}
          blankHandling={blankHandling}
          helperText={isFunnelNameError ? funnelNamesLoadErrorLabel : undefined}
          hasError={isFunnelNameError}
          onChange={handleFunnelNameChange}
        />
      </div>
      <div className='min-width-0'>
        <FilterStringChoice
          size='small'
          label={largestFunnelStepLabel}
          isLoading={isStepOptionsLoading}
          selectedOptions={selectedStepOptions}
          options={hasSelectedFunnel ? stepOptions : EMPTY_SELECTED_OPTIONS}
          formatOption={formatFunnelStepOption}
          blankHandling={blankHandling}
          helperText={showStepLoadError ? funnelStepsLoadErrorLabel : undefined}
          hasError={showStepLoadError}
          tooltipOnDisabled={isStepOptionsLoading ? undefined : stepDisabledTooltip}
          onChange={handleLargestStepChange}
        />
      </div>
    </div>
  );
};

export default ClientSessionBrowserFunnelFilterFields;
