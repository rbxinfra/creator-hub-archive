import { useMemo } from 'react';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import useGetLicenseRecommendations from '@modules/licenses/hooks/useGetLicenseRecommendations';
import { useIXPParameters } from '@modules/miscellaneous/hooks';

export const maxLicenseTiles = 12;

export type THomeLicense = {
  licenseId?: string;
  listingId: string;
  listingName: string;
  thumbnailAssetId?: number;
};

type TUseHomeLicensesResult = {
  /** True only for treatment users while recommendations load, so control never sees shells. */
  isLoading: boolean;
  licenses: THomeLicense[];
  requestId?: string;
};

const getNonBlank = (value?: string | null) => {
  const trimmed = value?.trim();
  return trimmed === '' ? undefined : trimmed;
};

const licenseSwimlanePlacements = ['aboveLearn', 'belowLearn'] as const;

export type TLicenseSwimlanePlacement = (typeof licenseSwimlanePlacements)[number];

const isLicenseSwimlanePlacement = (
  value: string | null | undefined,
): value is TLicenseSwimlanePlacement =>
  licenseSwimlanePlacements.some((placement) => placement === value);

/** Returns undefined, which hides the swimlane, until IXP loads and for `none` or unknown values. */
export const useLicenseSwimlanePlacement = (): TLicenseSwimlanePlacement | undefined => {
  const {
    params: { licenseSwimlanePlacement },
    isFetched,
  } = useIXPParameters(IXPLayers.CreatorHomeDiscovery);
  return isFetched && isLicenseSwimlanePlacement(licenseSwimlanePlacement)
    ? licenseSwimlanePlacement
    : undefined;
};

const useHomeLicenses = (): TUseHomeLicensesResult => {
  const isEnabled = useLicenseSwimlanePlacement() !== undefined;
  const { data, isPending } = useGetLicenseRecommendations(isEnabled, { includeFeatured: true });

  const licenses = useMemo(() => {
    if (!isEnabled) {
      return [];
    }

    const seenListingIds = new Set<string>();
    return (data?.recommendations ?? [])
      .flatMap((recommendation) => {
        const listingId = recommendation.listingId?.trim();
        if (!listingId || seenListingIds.has(listingId)) {
          return [];
        }

        const listingName =
          getNonBlank(recommendation.listingName) ??
          getNonBlank(recommendation.ipFamilyName) ??
          getNonBlank(recommendation.licenseName);
        if (!listingName) {
          return [];
        }

        seenListingIds.add(listingId);
        return [
          {
            licenseId: getNonBlank(recommendation.licenseId),
            listingId,
            listingName,
            thumbnailAssetId: recommendation.thumbnailAssetIds?.find(
              (assetId) => Number.isInteger(assetId) && assetId > 0,
            ),
          },
        ];
      })
      .slice(0, maxLicenseTiles);
  }, [data?.recommendations, isEnabled]);

  return {
    isLoading: isEnabled && isPending,
    licenses,
    requestId: data?.requestId ?? undefined,
  };
};

export default useHomeLicenses;
