'use memo';

import type { Context } from 'react';
import { useContext, useMemo } from 'react';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import type { RAQIV2ChartResource as ChartResource } from '@modules/clients/analytics';
import { CreatorResourceContext } from '../context/resourceContexts/CreatorResourceProvider';
import { UniverseResourceContext } from '../context/resourceContexts/UniverseResourceProvider';
import type { ChartResourceContextType } from '../types/ChartResourceContextType';

function getChartResourceContext(
  resourceType: ChartResourceType,
): Context<ChartResourceContextType | null> {
  switch (resourceType) {
    case ChartResourceType.Group:
      return CreatorResourceContext;
    case ChartResourceType.Universe:
      return UniverseResourceContext;
    case ChartResourceType.User:
      return CreatorResourceContext;
    default: {
      const exhaustiveCheck: never = resourceType;
      throw new Error(`Invalid resource type ${String(exhaustiveCheck)}`);
    }
  }
}

export default function useChartResourceProvider(
  resourceType: ChartResourceType,
): ChartResourceContextType | null {
  return useContext(getChartResourceContext(resourceType));
}

const useGetChartResource = (resourceTypes: ChartResourceType[]) => {
  // Read every chart-resource context unconditionally and in a fixed order, so the hook
  // count does not depend on resourceTypes, which can change between renders.
  const universeResourceProvider = useContext(UniverseResourceContext);
  const creatorResourceProvider = useContext(CreatorResourceContext);
  const providersByResourceType: Record<ChartResourceType, ChartResourceContextType | null> = {
    [ChartResourceType.Group]: creatorResourceProvider,
    [ChartResourceType.Universe]: universeResourceProvider,
    [ChartResourceType.User]: creatorResourceProvider,
  };

  const getChartResource = resourceTypes
    .map((resourceType) => providersByResourceType[resourceType]?.getChartResource)
    .find((chartResource) => !!chartResource);

  if (!getChartResource) {
    throw new Error(
      `No ChartResource was found. Make sure the component is wrapped in the appropriate ChartResource Provider`,
    );
  }
  return getChartResource;
};

export function useBestSupportedChartResourceOfTypes(
  resourceTypes: ChartResourceType[],
): ChartResource {
  const getChartResource = useGetChartResource(resourceTypes);
  return useMemo(() => getChartResource(), [getChartResource]);
}

export const useUniverseResource = (): ChartResource => {
  return useBestSupportedChartResourceOfTypes([ChartResourceType.Universe]);
};

export const useCreatorResource = (): ChartResource => {
  return useBestSupportedChartResourceOfTypes([ChartResourceType.Group, ChartResourceType.User]);
};
