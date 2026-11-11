import { useQuery } from '@tanstack/react-query';
import { RevenueTargetType } from '@rbx/client-content-licensing-api/v1';
import {
  resolveSalesAvenueProductForDisplay,
  SalesAvenueProductType,
  type SalesAvenueDisplaySelection,
} from '@modules/licenses/utils/salesAvenue';
import type { DisplayableRevenueTarget } from '../components/RevenueTargetCard';

const GET_RESOLVED_REVENUE_TARGETS_QUERY_KEY = (
  universeId: number | undefined,
  revenueTargets: DisplayableRevenueTarget[],
  allowPartialResults: boolean,
) =>
  [
    'resolvedRevenueTargets',
    universeId,
    allowPartialResults,
    revenueTargets.map(({ revenueTargetId, revenueTargetType }) => ({
      revenueTargetId,
      revenueTargetType,
    })),
  ] as const;

const getProductType = (
  revenueTargetType: DisplayableRevenueTarget['revenueTargetType'],
): SalesAvenueProductType =>
  revenueTargetType === RevenueTargetType.GamePass
    ? SalesAvenueProductType.GamePass
    : SalesAvenueProductType.DeveloperProduct;

interface UseResolveRevenueTargetsParams {
  universeId?: number;
  revenueTargets: DisplayableRevenueTarget[];
  allowPartialResults?: boolean;
}

/**
 * Hydrates agreement revenue-target IDs with their product names, prices, and icon asset IDs.
 */
export const useResolveRevenueTargets = ({
  universeId,
  revenueTargets,
  allowPartialResults = false,
}: UseResolveRevenueTargetsParams) =>
  useQuery({
    queryKey: GET_RESOLVED_REVENUE_TARGETS_QUERY_KEY(
      universeId,
      revenueTargets,
      allowPartialResults,
    ),
    queryFn: async () => {
      if (universeId === undefined) {
        throw new Error('Missing universe ID');
      }

      const resolutionRequests = revenueTargets.map(({ revenueTargetId, revenueTargetType }) =>
        resolveSalesAvenueProductForDisplay(
          Number(revenueTargetId),
          getProductType(revenueTargetType),
        ),
      );
      if (allowPartialResults) {
        const resolvedTargets = await Promise.allSettled(resolutionRequests);
        return resolvedTargets.flatMap((result): SalesAvenueDisplaySelection[] =>
          result.status === 'fulfilled' && result.value !== null ? [result.value] : [],
        );
      }

      const resolvedTargets = await Promise.all(resolutionRequests);
      return resolvedTargets.filter(
        (revenueTarget): revenueTarget is SalesAvenueDisplaySelection => revenueTarget !== null,
      );
    },
    enabled:
      universeId !== undefined &&
      Number.isFinite(universeId) &&
      universeId > 0 &&
      revenueTargets.length > 0,
  });

export default useResolveRevenueTargets;
