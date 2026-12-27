import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { useCreatorExperimentationClient } from '../../CreatorExperimentationClientProvider';

const sleep = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
const interval = 2000; // 2 seconds
const maxAttempts = 20;

export const getExperimentSRMDetectedQueryKey = (experimentId: string, universeId: number) => [
  'experiment-srm-detected',
  experimentId,
  universeId,
];

const useExperimentSRMDetected = (experimentId: string) => {
  const { id: universeId, isLoading: isUniverseLoading } = useUniverseResource();
  const client = useCreatorExperimentationClient();

  const fetchStats = useCallback(
    () =>
      client.v1UniversesUniverseIdExperimentExperimentIdStatsGet({
        universeId,
        experimentId,
      }),
    [client, universeId, experimentId],
  );

  const pollStats = useCallback(async () => {
    let response = await fetchStats();

    let attempts = 1;
    while (!response.done) {
      if (attempts > maxAttempts) {
        throw new Error('Error: reached out max number of attempts');
      }

      await sleep(interval);
      response = await fetchStats();

      attempts += 1;
    }

    if (!response.isError) {
      return response.experimentStats;
    }

    throw new Error(response.error.message, { cause: response.error });
  }, [fetchStats]);

  const { data, isPending } = useQuery({
    queryKey: getExperimentSRMDetectedQueryKey(experimentId, universeId),
    queryFn: pollStats,
    enabled: !isUniverseLoading,
  });

  return useMemo(
    () => ({
      isSRMDetected: data?.isSrmDetected ?? false,
      isLoading: isPending,
    }),
    [data?.isSrmDetected, isPending],
  );
};

export default useExperimentSRMDetected;
