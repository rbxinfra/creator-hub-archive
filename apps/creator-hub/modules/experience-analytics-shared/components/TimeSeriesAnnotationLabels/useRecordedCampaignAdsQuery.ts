import { skipToken, useQueries, useQuery } from '@tanstack/react-query';
import type { CampaignCreativePreview } from '@modules/clients/analytics/annotations/campaignCreatives';

export const recordedCampaignAdsFreshnessMs = 30_000;

// A Campaign's creatives do not depend on the marker time.
export const recordedCampaignAdsQueryKey = (scope: string, campaignId: string) =>
  ['campaign-creative-preview', scope, campaignId] as const;

// Keep hydrated previews observed while their chart is mounted. After the chart
// unmounts, normal query garbage collection removes the scoped entries.
export const useCampaignPreviewSubscriptions = (scope: string, campaignIds: string[]) => {
  useQueries({
    queries: campaignIds.map((id) => ({
      queryKey: recordedCampaignAdsQueryKey(scope, id),
      queryFn: skipToken,
      enabled: false,
      gcTime: 300_000,
    })),
  });
};

// Hydration populates this cache from one list and batched thumbnail read.
// An unhydrated tooltip must not start another per-Campaign creative request.
const useRecordedCampaignAdsQuery = (scope: string, campaignId: string) =>
  useQuery<CampaignCreativePreview>({
    queryKey: recordedCampaignAdsQueryKey(scope, campaignId),
    queryFn: skipToken,
    enabled: false,
    gcTime: 300_000,
  });

export default useRecordedCampaignAdsQuery;
