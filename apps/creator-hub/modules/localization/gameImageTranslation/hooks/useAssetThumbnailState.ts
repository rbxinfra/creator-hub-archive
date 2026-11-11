import { skipToken, useQuery } from '@tanstack/react-query';
import type { ThumbnailData } from '@rbx/thumbnails';
import {
  ReturnPolicy,
  ThumbnailClient,
  ThumbnailResponseState,
  ThumbnailTypes,
} from '@rbx/thumbnails';

/**
 * assetdelivery refuses to serve images that are still in moderation, so a failed URL lookup alone
 * can't tell "in review" apart from "broken". The thumbnails API reports the moderation state
 * (the same source the asset Configure page uses for its status placeholders), so this is only
 * queried as a fallback once the assetdelivery lookup has failed.
 */
const ASSET_THUMBNAIL_STATE_STALE_TIME = 5 * 60 * 1000;

async function fetchAssetThumbnail(assetId: number): Promise<ThumbnailData> {
  try {
    return await ThumbnailClient.getThumbnailImage(
      ThumbnailTypes.assetThumbnail,
      assetId,
      ReturnPolicy.PlaceHolder,
    );
  } catch {
    // Matches useThumbnailImage: a failed request is shown as temporarily unavailable.
    return { state: ThumbnailResponseState.TemporarilyUnavailable };
  }
}

export interface AssetThumbnailStateResult {
  thumbnail: ThumbnailData | null;
  isLoading: boolean;
}

export default function useAssetThumbnailState(
  assetId: number | null,
  isEnabled: boolean,
): AssetThumbnailStateResult {
  const isValidAssetId = assetId != null && Number.isFinite(assetId);
  const { data, isLoading } = useQuery({
    queryKey: ['gameImageTranslation', 'assetThumbnailState', assetId],
    queryFn: isEnabled && isValidAssetId ? () => fetchAssetThumbnail(assetId) : skipToken,
    refetchOnWindowFocus: false,
    staleTime: ASSET_THUMBNAIL_STATE_STALE_TIME,
  });

  return {
    thumbnail: data ?? null,
    isLoading,
  };
}
