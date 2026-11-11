import { useQuery } from '@tanstack/react-query';
import {
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-hub-analytics-config';
import { useFlag } from '@rbx/flags';
import { isExperimentSignificanceCaasEnabled as isExperimentSignificanceCaasEnabledFlag } from '@generated/flags/creatorAnalytics';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import makeRAQIV2Request from '@modules/experience-analytics-shared/utils/makeRAQIV2Request';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import { hasExperimentStarted } from '../../utils/experimentProperties';
import getExperimentTimeSpec from '../../utils/experimentTimeSpec';

// `unknown` covers a failed request, no batch results yet, and the flag being off.
export type ResolvedExperimentSignificance = 'significant' | 'notSignificant' | 'unknown';
// `pending` while the first request is in flight.
export type ExperimentSignificance = ResolvedExperimentSignificance | 'pending';

/**
 * Reads the `ExperimentSignificance` value: 1 when any goal or learning metric (built-in, ads or
 * custom) is significant for any treatment, 0 when none is. An empty result means IXP has no
 * batch results yet.
 */
export const toExperimentSignificance = (
  responses: RAQIV2QueryResponses | null | undefined,
): ResolvedExperimentSignificance => {
  const value = responses?.response?.values?.[0]?.dataPoints?.[0]?.value;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 'unknown';
  }
  return value > 0 ? 'significant' : 'notSignificant';
};

/**
 * Whether the experiment has a significant result: the CAaaS answer when there is one, and the
 * batch results' (`isExperimentStatsSig`) otherwise, so a CAaaS failure never changes behavior.
 */
export const resolveIsExperimentStatsSig = (
  significance: ResolvedExperimentSignificance,
  legacyIsStatsSig: boolean,
): boolean => (significance === 'unknown' ? legacyIsStatsSig : significance === 'significant');

/**
 * Experiment-level significance from the CAaaS `ExperimentSignificance` metric, behind
 * `isExperimentSignificanceCaasEnabled`. The query is cached by experiment, so the Results tab and
 * the ramp-up and rollout dialogs share one request.
 */
const useExperimentSignificance = (
  experiment: ValidExperiment | undefined,
): ExperimentSignificance => {
  const { ready: isFlagReady, value: isFlagValue } = useFlag(
    isExperimentSignificanceCaasEnabledFlag,
  );
  const isEnabled = isFlagReady && (isFlagValue ?? false);
  // Uncached: the request ends at "now", so the cached gateway would store a new entry per request
  // and never serve one.
  const { client: raqiClient } = useRAQIV2Client(true);
  const resource = useUniverseResource();

  const isQueryEnabled =
    isEnabled && !resource.isLoading && !!experiment && hasExperimentStarted(experiment.state);
  const { data, isPending } = useQuery({
    queryKey: ['experiment-significance', resource.id, experiment?.id, experiment?.state],
    queryFn: async () => {
      if (!experiment) {
        return 'unknown';
      }
      const responses = await makeRAQIV2Request(
        {
          resource,
          metric: RAQIV2Metric.ExperimentSignificance,
          granularity: RAQIV2MetricGranularity.None,
          breakdown: [],
          filter: [{ dimension: RAQIV2Dimension.Experiment, values: [experiment.id] }],
          timeSpec: getExperimentTimeSpec(experiment),
        },
        raqiClient,
      );
      return toExperimentSignificance(responses);
    },
    enabled: isQueryEnabled,
  });

  if (!isQueryEnabled) {
    return 'unknown';
  }
  if (isPending) {
    return 'pending';
  }
  return data ?? 'unknown';
};

export default useExperimentSignificance;
