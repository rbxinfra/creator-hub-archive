import { queryOptions, useQuery } from '@tanstack/react-query';
import { getCampaignName } from '@modules/clients/analytics/annotations/campaignName';

export const campaignNameQueryKey = (scope: string, campaignId: string) =>
  ['campaign-name', scope, campaignId] as const;

export const campaignNameFreshnessMs = 30_000;

export const campaignNameQueryOptions = (
  scope: string,
  campaignId: string,
  universeId: number | undefined,
) =>
  queryOptions({
    queryKey: campaignNameQueryKey(scope, campaignId),
    queryFn: ({ signal }) =>
      universeId ? getCampaignName(campaignId, universeId, signal) : Promise.resolve(null),
    retry: false,
    staleTime: campaignNameFreshnessMs,
    gcTime: 300_000,
  });

const useCampaignNameQuery = (scope: string, campaignId: string, universeId: number | undefined) =>
  useQuery({
    ...campaignNameQueryOptions(scope, campaignId, universeId),
    enabled: !!universeId,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retryOnMount: false,
  });

export default useCampaignNameQuery;
