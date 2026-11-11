import { LicenseType } from '@rbx/client-content-licensing-api/v1';

interface UseMarketplaceAgreementAssetCountParams {
  hydratedCount?: number | null;
  licenseType?: LicenseType;
}

const useMarketplaceAgreementAssetCount = ({
  hydratedCount,
  licenseType,
}: UseMarketplaceAgreementAssetCountParams) => {
  const countsAssets =
    licenseType === LicenseType.MarketplaceSale || licenseType === LicenseType.InternalLicense;

  return {
    assetCount: countsAssets ? (hydratedCount ?? undefined) : undefined,
    isError: false,
    isPending: false,
  };
};

export default useMarketplaceAgreementAssetCount;
