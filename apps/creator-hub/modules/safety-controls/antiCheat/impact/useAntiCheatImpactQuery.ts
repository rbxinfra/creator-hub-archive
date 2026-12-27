import { useQuery } from '@tanstack/react-query';
import type { AntiCheatImpactRequest } from './antiCheatImpact.types';
import { normalizeAntiCheatOperatingSystems } from './antiCheatImpactOperatingSystem';
import { useAntiCheatImpactClient } from './AntiCheatImpactProvider';

// The pipeline refreshes daily, so there's no point refetching within a session.
const IMPACT_STALE_TIME_MS = 60 * 60 * 1000;

export const getAntiCheatImpactQueryKey = ({
  universeId,
  startDate,
  endDate,
  operatingSystems,
}: AntiCheatImpactRequest) =>
  [
    'antiCheatImpact',
    universeId,
    startDate.getTime(),
    endDate.getTime(),
    normalizeAntiCheatOperatingSystems(operatingSystems).join(','),
  ] as const;

export const useAntiCheatImpactQuery = (request: AntiCheatImpactRequest) => {
  const client = useAntiCheatImpactClient();
  return useQuery({
    queryKey: getAntiCheatImpactQueryKey(request),
    queryFn: () => client.getImpact(request),
    staleTime: IMPACT_STALE_TIME_MS,
  });
};
