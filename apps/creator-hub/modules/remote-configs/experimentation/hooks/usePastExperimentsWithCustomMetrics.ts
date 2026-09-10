import type { PastExperimentWithCustomMetrics } from '../types/PastExperimentWithCustomMetrics';
import { MOCK_PAST_EXPERIMENTS } from '../utils/mockPastExperiments';

export type UsePastExperimentsWithCustomMetricsResult = {
  experiments: PastExperimentWithCustomMetrics[];
  isLoading: boolean;
  isError: boolean;
};

/**
 * Source for the "Add metric from past experiment" modal: the creator's past
 * experiments that have custom metrics, with those metrics attached.
 *
 * UI-ONLY STUB. Returns deterministic mock data because the experimentation
 * client cannot yet return custom metrics. Replace the body with a real query
 * once ALL of the following land (only PR #792 — the metric-template list
 * filter — is in flight; the rest are still missing):
 *
 *   1. creator-experience-config exposes custom-metric definitions in the
 *      experiments read response (list/get). #792 only adds *filtering*.
 *   2. creator-experience-config persists custom metrics on experiment
 *      create/update (creator-hub does not send them today).
 *   3. `@rbx/client-universe-configs-web-api` is regenerated + bumped to expose
 *      the #792 `metricTemplateType` filter and the custom-metric read/write
 *      fields, and the creator-hub dep is bumped.
 *   4. creator-hub's api adapter/types (makeValidatedExperimentationAPI,
 *      validExperimentationTypes) validate/map the API shape ↔ `CustomMetric`.
 *
 * The real implementation would then resemble:
 *   client.v1UniversesUniverseIdExperimentsGet({
 *     universeId,
 *     paramsMetricTemplateType: MetricTemplateType.Custom,
 *   })
 * mapping each returned experiment's custom metrics into `CustomMetric[]`.
 */
const usePastExperimentsWithCustomMetrics = (): UsePastExperimentsWithCustomMetricsResult => {
  return {
    experiments: MOCK_PAST_EXPERIMENTS,
    isLoading: false,
    isError: false,
  };
};

export default usePastExperimentsWithCustomMetrics;
