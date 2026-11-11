import { skipToken, useQuery } from '@tanstack/react-query';
import assetdeliveryClient from '@modules/clients/assetdelivery';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

/**
 * Localization image entries are stored as asset ids. `rbxassetid://<id>` is an engine-only
 * reference and does not render in an <img> tag, so the web UI must resolve the id to a real CDN
 * URL via assetdelivery (the same approach as place-thumbnails MediaPreview). Results are cached
 * and deduped per asset id by react-query so shared ids (e.g. a source image shown in the list and
 * the detail card) only fetch once.
 */
const ASSET_IMAGE_STALE_TIME = 5 * 60 * 1000;

/**
 * Resolves to null when assetdelivery has no location for the asset (e.g. it's still in moderation).
 * That's an expected state rather than an error, so it's cached like a success: an errored query
 * with no data refetches (and resets to loading) every time another component subscribes to it,
 * which made every AssetImage for the id flash back to a skeleton.
 */
async function fetchAssetImageUrl(
  assetId: number,
  placeId: number | undefined,
): Promise<string | null> {
  const assets = await assetdeliveryClient.getAssets([{ assetId, requestId: String(assetId) }], {
    placeId,
  });
  return assets[0]?.location ?? null;
}

export interface AssetImageUrlResult {
  url: string | null;
  isLoading: boolean;
  /** True when the request failed or assetdelivery couldn't resolve the asset to a URL. */
  isError: boolean;
}

export default function useAssetImageUrl(assetId: number | null): AssetImageUrlResult {
  const { gameDetails } = useCurrentGame();
  const placeId = gameDetails?.rootPlaceId ?? undefined;
  const isValidAssetId = assetId != null && Number.isFinite(assetId);
  const { data, isLoading, isError, isSuccess } = useQuery({
    queryKey: ['gameImageTranslation', 'assetImageUrl', assetId, placeId],
    queryFn: isValidAssetId ? () => fetchAssetImageUrl(assetId, placeId) : skipToken,
    refetchOnWindowFocus: false,
    staleTime: ASSET_IMAGE_STALE_TIME,
  });

  return {
    url: data ?? null,
    isLoading,
    isError: isError || (isSuccess && data == null),
  };
}
