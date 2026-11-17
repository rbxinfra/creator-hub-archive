import { useMemo } from 'react';
import type { GamePassConfigV2 } from '@modules/clients/passes';
import type { GetFeaturesByScopeResponse } from '@modules/clients/shops';
import { useGetShopFeaturesByUniverse } from '../../queries/useGetShopFeaturesByUniverse';

// Module scope keeps the selected Set stable between renders
const selectRecommendedPassIds = (data: GetFeaturesByScopeResponse): ReadonlySet<number> =>
  new Set(data.gamePassTrialRecommendations);

type UseRecommendedGamePassesParams = {
  universeId: number;
  passes: GamePassConfigV2[];
};

/**
 * Narrows a universe's passes to the on-sale passes recommended for a free trial that don't
 * have one enabled yet. A failed shop features request means there are no recommendations.
 */
export function useRecommendedGamePasses({ universeId, passes }: UseRecommendedGamePassesParams) {
  const { data: recommendedPassIds, isLoading } = useGetShopFeaturesByUniverse(universeId, {
    select: selectRecommendedPassIds,
  });

  const recommendedPasses = useMemo(
    () =>
      passes.filter(
        (pass) =>
          !!recommendedPassIds?.has(pass.gamePassId) && pass.isForSale && !pass.isTrialEnabled,
      ),
    [passes, recommendedPassIds],
  );

  return { data: recommendedPasses, isLoading };
}
