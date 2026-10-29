import { useQueries } from '@tanstack/react-query';
import creatorTransparencyClient from '@modules/clients/creatorTransparency';
import { getGameViolationDetailsQueryKey } from './useGameViolationDetails';
import { getLatestActivityAt } from './useSeenViolations';

// Only the violation details have the appeals, so this reads each one. A violation whose details
// haven't loaded is left out.
const useLatestActivityTimes = (universeId: number, violationIds: string[]) =>
  useQueries({
    queries: violationIds.map((violationId) => ({
      queryKey: getGameViolationDetailsQueryKey(universeId, violationId),
      queryFn: () => creatorTransparencyClient.getUniverseViolation(universeId, violationId),
    })),
    combine: (results) =>
      Object.fromEntries(
        violationIds.flatMap<[string, number]>((violationId, index) => {
          const details = results[index]?.data;
          return details ? [[violationId, getLatestActivityAt(details)]] : [];
        }),
      ),
  });

export default useLatestActivityTimes;
