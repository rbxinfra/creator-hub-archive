import { useQuery } from '@tanstack/react-query';
import {
  LiveStatsMetric,
  type UniversePerformanceRaqiClient,
} from '@modules/clients/analytics/universePerformanceRaqi';

const POLL_INTERVAL = 60_000;

const useLiveServerCount = (
  universeId: number,
  universePerformanceRaqiClient: UniversePerformanceRaqiClient,
) => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['liveStatsServerCount', universeId],
    queryFn: async () => {
      const response = await universePerformanceRaqiClient.getLiveStatsTotal({
        universeId,
        metric: LiveStatsMetric.ActiveServers,
        filters: null,
      });
      if (response.values?.length && response.values[0].datapoints?.length) {
        return response.values[0].datapoints[0].value ?? 0;
      }
      return 0;
    },
    enabled: universeId >= 0,
    refetchInterval: POLL_INTERVAL,
  });

  return { serverCount: data ?? 0, isLoading, hasError: isError };
};

export default useLiveServerCount;
