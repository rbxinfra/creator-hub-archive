import { throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import {
  AssetsApi,
  RobloxWebResponsesThumbnailsThumbnailResponseStateEnum,
  V1AssetsGetFormatEnum,
  V1AssetsGetIsCircularEnum,
  V1AssetsGetReturnPolicyEnum,
  V1AssetsGetSizeEnum,
} from '@rbx/client-thumbnails/v1';
import { createClientConfiguration } from '../../utils/createClientConfiguration';

const thumbnailBatchSize = 100;
const thumbnailsApi = new AssetsApi(createClientConfiguration('thumbnails', 'bedev1'));

export type CampaignCreativePreview = {
  /** The one preview image, when its thumbnail is available. */
  imageUrls: string[];
  firstImageUrl: string | null;
  /** Number of creatives the Campaign advertises, for the +N count. */
  creativeCount: number;
};

export const emptyCampaignCreativePreview: CampaignCreativePreview = {
  imageUrls: [],
  firstImageUrl: null,
  creativeCount: 0,
};

/**
 * Preview the first creative of each Campaign. These are the Campaign's creatives from
 * the list, not a snapshot of which Ads were active at an event; the list is unordered
 * by creation time, so "first" is only deterministic, not the oldest.
 * Thumbnails for all Campaigns are read in as few batched requests as possible.
 */
export const getCampaignCreativePreviews = async (
  assetIdsByCampaign: Record<string, number[]>,
  signal: AbortSignal,
): Promise<Record<string, CampaignCreativePreview>> => {
  const firstAssetIds = new Set<number>();
  Object.values(assetIdsByCampaign).forEach(([first]) => {
    if (first !== undefined) {
      firstAssetIds.add(first);
    }
  });
  const ids = [...firstAssetIds];
  const images = new Map<number, string>();
  for (let index = 0; index < ids.length; index += thumbnailBatchSize) {
    throwIfAborted(signal);
    const response = await thumbnailsApi.v1AssetsGet(
      {
        assetIds: ids.slice(index, index + thumbnailBatchSize),
        returnPolicy: V1AssetsGetReturnPolicyEnum.PlaceHolder,
        size: V1AssetsGetSizeEnum._150x150,
        format: V1AssetsGetFormatEnum.Webp,
        isCircular: V1AssetsGetIsCircularEnum.False,
      },
      { signal },
    );
    response.data?.forEach((thumbnail) => {
      if (
        thumbnail.targetId &&
        ids.includes(thumbnail.targetId) &&
        thumbnail.imageUrl &&
        thumbnail.state === RobloxWebResponsesThumbnailsThumbnailResponseStateEnum.Completed
      ) {
        images.set(thumbnail.targetId, thumbnail.imageUrl);
      }
    });
  }
  return Object.fromEntries(
    Object.entries(assetIdsByCampaign).map(([campaignId, assetIds]) => {
      const [first] = assetIds;
      const image = first === undefined ? null : (images.get(first) ?? null);
      return [
        campaignId,
        { imageUrls: image ? [image] : [], firstImageUrl: image, creativeCount: assetIds.length },
      ];
    }),
  );
};
