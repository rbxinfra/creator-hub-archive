import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import developerAdsStatsClient from '@modules/clients/developerAdsStats';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { PlacementType, normalizePlacements } from '../types/placementTypes';

// Scoping the Managed Rewarded tab to Play with Reward has to happen by placement
// id rather than by placement type. Only request and fill rows carry a placement
// type; impressions, earnings and reward grants come from the viewability event,
// which has none, so a type filter drops them entirely. Placement id is on every
// row, and the placement service is the only thing that knows which ids are Play
// with Reward, so the id set has to be resolved here and fed in as a page filter.
//
// Callers must treat an empty result as "cannot scope" rather than "no filter":
// `sanitizeFilterValuesForBackend` drops a filter whose values are empty, which
// would quietly widen the tab back to all rewarded video.
const usePlayWithRewardPlacementIds = (isEnabled: boolean) => {
  const { id: universeId } = useUniverseResource();

  const { data, isError, isLoading } = useQuery({
    queryKey: ['immersive-ads', 'play-with-reward-placement-ids', universeId],
    queryFn: () => developerAdsStatsClient.getPlacements({ universeId }),
    enabled: isEnabled && universeId > 0,
  });

  // `otherPlacementIds` is the complement, used to keep Play with Reward out of
  // the Custom Rewarded tab. It has to be an explicit id list rather than a
  // negation because `RAQIV2QueryFilter` is `{ dimension, values }` with no
  // operator — every filter is an IN, so the only way to exclude is to include
  // everything else. Same empty-set caveat as above: an empty list means
  // "cannot scope", not "no filter".
  //
  // `templatePlacementIds` are the In-game template (AdPlacement) placements,
  // and `customPlacementIds` are the ones that are neither Play with Reward nor
  // a template, for callers that split templates out of In-game custom too.
  //
  // `playWithRewardPlacements` and `templatePlacements` are the full placements
  // behind those id lists, for callers that need names or reward items.
  const {
    placementIds,
    otherPlacementIds,
    templatePlacementIds,
    customPlacementIds,
    playWithRewardPlacements,
    templatePlacements,
  } = useMemo(() => {
    const placements = normalizePlacements(data ?? []);
    const toId = (placement: { id: number | string }) => String(placement.id);
    const playWithReward = placements.filter(
      (placement) => placement.type === PlacementType.PlayWithReward,
    );
    const template = placements.filter((placement) => placement.type === PlacementType.AdPlacement);

    return {
      playWithRewardPlacements: playWithReward,
      templatePlacements: template,
      placementIds: playWithReward.map(toId),
      otherPlacementIds: placements
        .filter((placement) => placement.type !== PlacementType.PlayWithReward)
        .map(toId),
      templatePlacementIds: template.map(toId),
      customPlacementIds: placements
        .filter(
          (placement) =>
            placement.type !== PlacementType.PlayWithReward &&
            placement.type !== PlacementType.AdPlacement,
        )
        .map(toId),
    };
  }, [data]);

  return {
    placementIds,
    otherPlacementIds,
    templatePlacementIds,
    customPlacementIds,
    playWithRewardPlacements,
    templatePlacements,
    isError,
    isLoading,
  };
};

export default usePlayWithRewardPlacementIds;
