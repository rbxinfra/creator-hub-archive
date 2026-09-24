import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import type { ValidGetExperimentCustomMetricsResponse } from '../../api/validExperimentationTypes';
import { useCreatorExperimentationClient } from '../../CreatorExperimentationClientProvider';
import type { CustomMetric } from '../types/CustomMetric';
import { experimentIdPlaceholder } from './useExperiment';

export const getExperimentCustomMetricsQueryKey = (experimentId: string, universeId: number) => [
  'get-creator-experiment-custom-metrics',
  experimentId,
  universeId,
];

/**
 * Fetches an experiment's custom metrics from the dedicated per-experiment
 * read endpoint (creator-experience-config #800) and reconstructs them into the
 * form `CustomMetric` domain model. The single-experiment read does not carry
 * custom metrics, so this is the only way to hydrate them for the edit form.
 *
 * `enabled` should be gated by the caller on the isCustomMetricsBackendEnabled
 * flag; when disabled, pass `enabled: false` to skip the request entirely.
 */
const useExperimentCustomMetrics = ({
  experimentId,
  enabled = true,
}: {
  experimentId: string;
  enabled?: boolean;
}): { customMetrics: CustomMetric[]; isLoading: boolean; isError: boolean } => {
  const { id: universeId, isLoading: isUniverseLoading } = useUniverseResource();
  const client = useCreatorExperimentationClient();

  const { data, isPending, error } = useQuery({
    queryKey: getExperimentCustomMetricsQueryKey(experimentId, universeId),
    queryFn: (): Promise<ValidGetExperimentCustomMetricsResponse> =>
      client.v1UniversesUniverseIdExperimentExperimentIdCustomMetricsGet({
        universeId,
        experimentId,
      }),
    enabled: enabled && !isUniverseLoading && experimentId !== experimentIdPlaceholder,
  });

  return useMemo(
    () => ({
      customMetrics: data?.customMetrics ?? [],
      isLoading: isPending,
      isError: !!error,
    }),
    [data, isPending, error],
  );
};

export default useExperimentCustomMetrics;
