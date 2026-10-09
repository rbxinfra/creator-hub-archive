import { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { isCustomMetricsBackendEnabled as isCustomMetricsBackendEnabledFlag } from '@generated/flags/creatorAnalytics';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import type { CustomMetric } from '../types/CustomMetric';
import { MetricTemplateType } from '../types/MetricTemplateType';
import { MOCK_EXPERIMENT_CUSTOM_METRICS } from '../utils/mockExperimentCustomMetrics';

/**
 * The custom metrics to display on the experiment details page.
 *
 * When `isCustomMetricsBackendEnabled` is on, returns the experiment's real
 * custom metrics — reconstructed from the resolved `metricConfiguration`
 * (creator-experience-config #815) and only when the experiment uses the Custom
 * metric set. When the flag is off, returns a deterministic mock so the card is
 * demoable behind the `isExperimentationTemplatesEnabled` UI flag alone, before
 * the backend read is enabled. This mirrors the mock swap in
 * `usePastExperimentsWithCustomMetrics` (and the write-path
 * `mockUniverseExperimentationApi`) and is the single point to remove once the
 * backend read ships everywhere.
 */
const useExperimentDetailCustomMetrics = (experiment?: ValidExperiment): CustomMetric[] => {
  const { id: universeId } = useUniverseResource();
  const { ready, value } = useFlag(isCustomMetricsBackendEnabledFlag, { universeId });
  const isBackendEnabled = ready && (value ?? false);

  return useMemo(() => {
    if (!isBackendEnabled) {
      return MOCK_EXPERIMENT_CUSTOM_METRICS;
    }
    if (experiment?.metricTemplateType !== MetricTemplateType.Custom) {
      return [];
    }
    return experiment.customMetrics ?? [];
  }, [experiment, isBackendEnabled]);
};

export default useExperimentDetailCustomMetrics;
