import { throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import { AdsManagementApi } from '@rbx/client-ads-management-api/v1';
import { createClientConfiguration } from '../../utils/createClientConfiguration';

// The public client uses /public/v1 paths internally; the existing Ads Manager
// gateway maps those paths to /ads-management/v1 in every environment.
const campaignListApi = new AdsManagementApi(
  createClientConfiguration('ads-management', 'bedev2', {
    middleware: [
      {
        pre: async ({ url, init }) => ({
          url: url.replace('/ads-management/public/', '/ads-management/'),
          init,
        }),
      },
    ],
  }),
);

export type CampaignListEntry = { name?: string; assetIds: number[] };

const parseCreativeAssetIds = (raw: unknown): number[] => {
  const ids: number[] = [];
  if (Array.isArray(raw)) {
    raw.forEach((value) => {
      const id = Number(value);
      if (
        (typeof value === 'string' || typeof value === 'number') &&
        /^\d+$/.test(String(value)) &&
        Number.isSafeInteger(id) &&
        id > 0 &&
        !ids.includes(id)
      ) {
        ids.push(id);
      }
    });
  }
  return ids;
};

/**
 * Read at most two list pages, retaining only the requested Campaigns of this chart's
 * experience: current name and the Campaign's creative asset IDs (a creative set, not an
 * event-time snapshot; the list order is not creation order).
 */
export const getCampaignListEntriesForUniverse = async (
  campaignIds: string[],
  universeId: number,
  signal: AbortSignal,
): Promise<Record<string, CampaignListEntry>> => {
  const requested = new Set(campaignIds.map((id) => id.toLowerCase()));
  const entries: Record<string, CampaignListEntry> = {};
  const seenTokens = new Set<string>();
  let pageToken: string | undefined;
  for (let page = 0; page < 2 && requested.size > 0; page += 1) {
    throwIfAborted(signal);
    const response = await campaignListApi.listCampaigns(
      { targetUniverseIds: [String(universeId)], maxPageSize: 100, pageToken },
      { signal },
    );
    throwIfAborted(signal);
    for (const campaign of response.campaigns ?? []) {
      const id = campaign.id?.toLowerCase();
      if (id && requested.has(id) && campaign.targetUniverseId === String(universeId)) {
        const name = campaign.name?.trim();
        entries[id] = {
          ...(name ? { name } : {}),
          assetIds: parseCreativeAssetIds(campaign.creativeAssetIds),
        };
        requested.delete(id);
      }
    }
    const next = response.nextPageToken;
    if (!next || requested.size === 0) {
      break;
    }
    if (seenTokens.has(next)) {
      throw new Error('Campaign list repeated its page token');
    }
    seenTokens.add(next);
    pageToken = next;
  }
  return entries;
};

/** Names only, from the same bounded list read. */
export const getCampaignNamesForUniverse = async (
  campaignIds: string[],
  universeId: number,
  signal: AbortSignal,
): Promise<Record<string, string>> => {
  const entries = await getCampaignListEntriesForUniverse(campaignIds, universeId, signal);
  return Object.fromEntries(
    Object.entries(entries).flatMap(([id, entry]) => (entry.name ? [[id, entry.name]] : [])),
  );
};

// This is the current Campaign name, not a historical name from the event.
export const getCampaignName = async (
  campaignId: string,
  universeId: number,
  signal: AbortSignal,
) => {
  const campaign = await campaignListApi.getCampaign({ id: campaignId }, { signal });
  if (
    campaign.id?.toLowerCase() !== campaignId.toLowerCase() ||
    campaign.targetUniverseId !== String(universeId)
  ) {
    throw new Error('Campaign response does not match the chart');
  }
  const name = campaign.name?.trim();
  return name?.length ? name : null;
};
