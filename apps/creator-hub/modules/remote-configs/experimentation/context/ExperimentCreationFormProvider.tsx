import type { FC } from 'react';
import React, { useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { FormMode } from '@modules/miscellaneous/common';
import { RpnOperator } from '../../api/universeConfigsClientEnums';
import {
  ExperimentProductType,
  ExperimentState,
} from '../../api/universeExperimentationClientEnums';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import { targetingCriteriaToTargetingClauses } from '../../utils/experimentTargetingTransforms';
import type { CustomMetric } from '../types/CustomMetric';
import type { ExperimentFormData } from '../types/FormData';
import { MetricTemplateType } from '../types/MetricTemplateType';
import { defaultGoalMetrics, getDefaultFormData } from '../utils/getDefaultFormData';
import useVariantsConfigurationProvider from './VariantsConfigurationContext';

type ExperimentCreationFormProviderProps = {
  experimentType: ExperimentProductType;
  experiment?: ValidExperiment;
  // Custom metrics hydrated from the backend for the experiment being edited
  // (fetched by the page, gated by isCustomMetricsBackendEnabled). Empty when
  // creating, when the flag is off, or when the experiment has none.
  hydratedCustomMetrics?: CustomMetric[];
  children: React.ReactNode;
};

// Stable empty reference for the default `hydratedCustomMetrics` prop.
const NO_HYDRATED_CUSTOM_METRICS: CustomMetric[] = [];

const normalizeExperimentTargetingClauses = (
  experiment: ValidExperiment,
): ExperimentFormData['targetingClauses'] =>
  experiment.targetingCriteria
    ? targetingCriteriaToTargetingClauses(experiment.targetingCriteria).map((clause) => ({
        ...clause,
        joinerToNext: RpnOperator.And,
      }))
    : [];

const ExperimentCreationFormProvider: FC<ExperimentCreationFormProviderProps> = ({
  experimentType,
  experiment,
  hydratedCustomMetrics = NO_HYDRATED_CUSTOM_METRICS,
  children,
}) => {
  const { transformValidVariantsToFormData: transformToConfigsFormData } =
    useVariantsConfigurationProvider(ExperimentProductType.Configs);
  const { transformValidVariantsToFormData: transformToMatchmakingFormData } =
    useVariantsConfigurationProvider(ExperimentProductType.Matchmaking);

  const defaultFormValues: ExperimentFormData = useMemo(() => {
    if (!experiment) {
      return getDefaultFormData(experimentType);
    }
    const { name, goalMetrics, exposurePercent, durationDays } = experiment;

    const defaultFormData = getDefaultFormData(experiment.experimentType);

    const base = {
      ...defaultFormData,
      scheduledAt:
        experiment.state === ExperimentState.Scheduled
          ? experiment.scheduledTime
          : defaultFormData.scheduledAt,
      name,
      exposurePercent,
      goalMetric:
        goalMetrics.find((metric) => !defaultGoalMetrics.includes(metric)) ?? goalMetrics[0],
      durationDays,
      targetingClauses:
        experiment.experimentType === ExperimentProductType.Configs
          ? normalizeExperimentTargetingClauses(experiment)
          : [],
      // Hydrate the metric set + custom metrics + primary custom goal from the
      // read `metricConfiguration` (creator-experience-config#815) when present.
      // Until the generated client exposes that field, fall back to the
      // per-experiment custom metrics prop and infer the template type (Custom
      // when there are custom metrics). Once #815 is wired end to end this
      // fallback — and the `hydratedCustomMetrics` prop — can be removed.
      customMetrics: experiment.customMetrics ?? hydratedCustomMetrics,
      metricTemplateType:
        experiment.metricTemplateType ??
        (hydratedCustomMetrics.length > 0
          ? MetricTemplateType.Custom
          : defaultFormData.metricTemplateType),
      goalCustomMetricClientId:
        experiment.goalCustomMetricClientId ?? defaultFormData.goalCustomMetricClientId,
    };

    switch (experiment.experimentType) {
      case ExperimentProductType.Configs:
        return {
          ...base,
          ...transformToConfigsFormData(experiment.variants),
        };
      case ExperimentProductType.Matchmaking:
        return {
          ...base,
          ...transformToMatchmakingFormData(experiment.variants),
        };
      default: {
        const exhaustiveCheck: never = experiment;
        throw new Error(`Unknown experiment type: ${String(exhaustiveCheck)}`);
      }
    }
  }, [
    experiment,
    experimentType,
    hydratedCustomMetrics,
    transformToConfigsFormData,
    transformToMatchmakingFormData,
  ]);

  const methods = useForm<ExperimentFormData>({
    defaultValues: defaultFormValues,
    mode: FormMode.All,
  });

  return <FormProvider {...methods}>{children}</FormProvider>;
};

export default ExperimentCreationFormProvider;
