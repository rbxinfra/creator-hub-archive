import { useQuery } from '@tanstack/react-query';
import creatorTransparencyClient from '@modules/clients/creatorTransparency';

export const getGameViolationsQueryKey = (universeId: number) =>
  ['gameAppeals', universeId, 'violations'] as const;

const useGameViolations = (universeId: number) =>
  useQuery({
    queryKey: getGameViolationsQueryKey(universeId),
    queryFn: () => creatorTransparencyClient.listUniverseViolations(universeId),
  });

export default useGameViolations;
