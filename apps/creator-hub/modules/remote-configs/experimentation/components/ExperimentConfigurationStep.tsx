import type { FC } from 'react';
import React, { useCallback, useEffect, useMemo } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useFlag } from '@rbx/flags';
import { Grid } from '@rbx/ui';
import { isCustomMetricsBackendEnabled as isCustomMetricsBackendEnabledFlag } from '@generated/flags/creatorAnalytics';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import {
  ExperimentOperationStatus,
  ExperimentProductType,
} from '../../api/universeExperimentationClientEnums';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import useCanConfigureOrPublish from '../../hooks/useCanConfigureOrPublish';
import {
  hasTargetingCriteriaTokens,
  targetingClausesToTargetingCriteria,
} from '../../utils/experimentTargetingTransforms';
import ConfigsExperimentConfigurationStep from '../configs/ConfigsExperimentConfigurationStep';
import useVariantsConfigurationProvider from '../context/VariantsConfigurationContext';
import useExperimentActionsWithOperationStatusObserver from '../hooks/useExperimentActionWithOperationStatusObserver';
import MatchmakingExperimentConfigurationStep from '../matchmaking-experiments/MatchmakingExperimentConfigurationStep';
import type { ExperimentFormData } from '../types/FormData';
import { configurationStepFormDataKeys, setupStepFormDataKeys } from '../types/FormData';
import type { MetricSelectionConfiguration } from '../types/MetricSelectionConfiguration';
import { MetricTemplateType } from '../types/MetricTemplateType';
import { defaultGoalMetrics } from '../utils/getDefaultFormData';
import CreationStepperButtons from './CreationStepperButtons';
import MDECardInForm from './MDECardInForm';

type ExperimentConfigurationStepProps = {
  onPrev: () => void;
  onCancel: () => void;
  experimentType: ExperimentProductType;
  experiment?: ValidExperiment;
  onNext: (experimentId?: string) => void;
};

const ExperimentConfigurationStep: FC<ExperimentConfigurationStepProps> = ({
  onPrev,
  onCancel,
  experimentType,
  experiment: givenExperiment,
  onNext,
}) => {
  const { id: universeId } = useUniverseResource();
  const { canPublish, publishErrorMessage } = useCanConfigureOrPublish();
  const {
    control,
    handleSubmit,
    reset,
    getValues,
    getFieldState,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- test
    formState: { dirtyFields },
  } = useFormContext<ExperimentFormData>();
  const { createExperiment, updateExperiment, getExperimentOperationStatus } =
    useExperimentActionsWithOperationStatusObserver();
  const { transformVariantsFormDataToValidVariants } =
    useVariantsConfigurationProvider(experimentType);
  const { ready: isCustomMetricsBackendReady, value: isCustomMetricsBackendValue } = useFlag(
    isCustomMetricsBackendEnabledFlag,
    { universeId },
  );
  const useMetricConfiguration =
    isCustomMetricsBackendReady && (isCustomMetricsBackendValue ?? false);

  const onExperimentUpdateOperationSuccess = useCallback(
    ({ experiment }: { experiment: ValidExperiment }) => {
      // After successfully creating or updating an experiment, reset the form values to clear the 'isDirty' state.
      // This ensures that clicking 'Next' again won't trigger another update if the form hasn't changed.
      reset(getValues());
      onNext(experiment.id);
    },
    [getValues, onNext, reset],
  );

  const configurationForm = useMemo(() => {
    switch (experimentType) {
      case ExperimentProductType.Configs:
        return <ConfigsExperimentConfigurationStep />;
      case ExperimentProductType.Matchmaking:
        return <MatchmakingExperimentConfigurationStep />;
      default: {
        const exhaustiveCheck: never = experimentType;
        return exhaustiveCheck;
      }
    }
  }, [experimentType]);

  const onSubmit = useMemo(
    () =>
      handleSubmit(async (data: ExperimentFormData) => {
        const validExperimentConfig = transformVariantsFormDataToValidVariants(data);

        // Bundle the metric set + primary goal + custom metrics into one
        // selection object when the backend flag is on and a metric set is
        // chosen; its presence switches the request to the new
        // metricConfiguration path (otherwise the legacy goalMetric is used).
        // A custom metric may be the primary goal — in that case there is no
        // built-in goal metric.
        // A custom metric is only the primary goal for the Custom set — gating
        // on the template type means a stale custom-goal selection left over
        // from switching to Default/Ads is neither treated as the goal here nor
        // sent as the primary goal by the adapter.
        const hasCustomGoalMetric =
          data.metricTemplateType === MetricTemplateType.Custom &&
          !!data.goalCustomMetricClientId &&
          data.customMetrics.some((metric) => metric.id === data.goalCustomMetricClientId);
        const metricSelection: MetricSelectionConfiguration | undefined =
          useMetricConfiguration && data.metricTemplateType !== null
            ? {
                metricTemplateType: data.metricTemplateType,
                goalMetric: hasCustomGoalMetric ? null : (data.goalMetric ?? defaultGoalMetrics[0]),
                goalCustomMetricClientId: hasCustomGoalMetric
                  ? data.goalCustomMetricClientId
                  : null,
                customMetrics: data.customMetrics,
                // Pristine originals (edit flow) so the adapter can tell an
                // unchanged hydrated metric from an edited one.
                originalCustomMetrics: givenExperiment?.customMetrics ?? [],
              }
            : undefined;

        if (givenExperiment) {
          if (
            setupStepFormDataKeys.every((key) => !getFieldState(key).isDirty) &&
            configurationStepFormDataKeys.every((key) => !getFieldState(key).isDirty)
          ) {
            // Skip updating experiment if nothing changed
            onNext();
            return;
          }

          const shouldPreserveEmptyTargetingRule = hasTargetingCriteriaTokens(
            givenExperiment.targetingCriteria,
          );

          const targetingCriteria =
            experimentType === ExperimentProductType.Configs
              ? targetingClausesToTargetingCriteria(data.targetingClauses, {
                  shouldPreserveEmptyRule: shouldPreserveEmptyTargetingRule,
                })
              : undefined;

          updateExperiment(
            {
              experimentId: givenExperiment.id,
              experimentName: data.name,
              exposurePercent: data.exposurePercent,
              goalMetric: data.goalMetric ?? defaultGoalMetrics[0],
              durationDays: data.durationDays,
              targetingCriteria,
              metricSelection,
              // Only signal the metric-config path when a selection was actually
              // built; otherwise the update falls back to the legacy goal metric
              // so a goal change still persists (rather than being omitted).
              useMetricConfiguration: metricSelection !== undefined,
              ...validExperimentConfig,
            },
            {
              onSuccess: onExperimentUpdateOperationSuccess,
            },
          );
        } else {
          createExperiment(
            {
              experimentName: data.name,
              exposurePercent: data.exposurePercent,
              goalMetric: data.goalMetric ?? defaultGoalMetrics[0],
              durationDays: data.durationDays,
              targetingCriteria:
                experimentType === ExperimentProductType.Configs
                  ? targetingClausesToTargetingCriteria(data.targetingClauses)
                  : undefined,
              metricSelection,
              // Only signal the metric-config path when a selection was actually
              // built; otherwise the update falls back to the legacy goal metric
              // so a goal change still persists (rather than being omitted).
              useMetricConfiguration: metricSelection !== undefined,
              ...validExperimentConfig,
            },
            {
              onSuccess: onExperimentUpdateOperationSuccess,
            },
          );
        }
      }),
    [
      handleSubmit,
      transformVariantsFormDataToValidVariants,
      givenExperiment,
      updateExperiment,
      onExperimentUpdateOperationSuccess,
      getFieldState,
      onNext,
      createExperiment,
      experimentType,
      useMetricConfiguration,
    ],
  );

  const experimentName = useWatch({ control, name: 'name' });
  const experimentStatus = useMemo(() => {
    // If no 'givenExperiment' exists, meaning we are creating a new experiment
    // Use experimentName as the key to grab operation status
    return getExperimentOperationStatus(givenExperiment?.id ?? experimentName);
  }, [givenExperiment?.id, experimentName, getExperimentOperationStatus]);

  const isCreatingOrUpdatingExperiment =
    experimentStatus === ExperimentOperationStatus.Creating ||
    experimentStatus === ExperimentOperationStatus.Updating;

  // Configuration step requires experimentName to be set
  // If the experiment name is not set, go back to the previous step
  useEffect(() => {
    if (!experimentName) {
      onPrev();
    }
  }, [experimentName, onPrev]);

  return (
    <Grid
      container
      flexDirection='column'
      gap='32px'
      width='100%'
      component='form'
      onSubmit={onSubmit}>
      {configurationForm}
      <MDECardInForm forceInSeparateContainer />
      <CreationStepperButtons
        isCancelButtonDisabled={isCreatingOrUpdatingExperiment}
        isPrevButtonDisabled={isCreatingOrUpdatingExperiment}
        onCancel={onCancel}
        isSubmitButtonLoading={isCreatingOrUpdatingExperiment}
        isSubmitButtonDisabled={!canPublish}
        message={canPublish ? undefined : publishErrorMessage}
        onPrev={onPrev}
      />
    </Grid>
  );
};

export default ExperimentConfigurationStep;
