import type { UseQueryResult } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import type { CreatorInsightData, ToolboxItemDetails } from '@rbx/client-toolbox-service/v1';
import { CategoryType } from '@rbx/client-toolbox-service/v1';
import toolboxClient from './toolboxService';

// NOTE: This is needed to prevent query key clashes since the query key isn’t affected by which file it is in.
const KEY_PREFIX = 'toolboxService_';

export function useFetchCreatorInsights(
  assetType: CategoryType = CategoryType.Model,
): UseQueryResult<CreatorInsightData[]> {
  return useQuery({
    enabled: true,
    queryKey: [`${KEY_PREFIX}fetchInsights`, assetType],
    queryFn: async () => {
      const result = await toolboxClient.getCreatorInsightTable(assetType);
      return result;
    },
  });
}

export function useFetchItemDetails(
  assetId: number,
  enabled = true,
): UseQueryResult<ToolboxItemDetails | null> {
  return useQuery({
    enabled,
    queryKey: [`${KEY_PREFIX}fetchItemDetails`, assetId],
    queryFn: async () => {
      if (!assetId || assetId <= 0) {
        return null;
      }

      const result = await toolboxClient.getItemDetails([assetId]);
      const items = result?.items ?? [];
      return items.length === 1 ? items[0] : null;
    },
  });
}
