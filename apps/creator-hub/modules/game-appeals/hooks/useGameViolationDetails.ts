import { useQuery } from '@tanstack/react-query';
import creatorTransparencyClient from '@modules/clients/creatorTransparency';
import { getGameViolationsQueryKey } from './useGameViolations';

export const getGameViolationDetailsQueryKey = (universeId: number, violationId: string) =>
  [...getGameViolationsQueryKey(universeId), violationId] as const;

const useGameViolationDetails = (universeId: number, violationId: string) =>
  useQuery({
    queryKey: getGameViolationDetailsQueryKey(universeId, violationId),
    queryFn: () => creatorTransparencyClient.getUniverseViolation(universeId, violationId),
  });

export default useGameViolationDetails;
