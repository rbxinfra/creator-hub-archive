import { LicenseType } from '@rbx/client-content-licensing-api/v1';

interface UseMarketplaceAgreementAssetCountParams {
  hydratedCount?: number | null;
  hydratedMaxCount?: number | null;
  licenseType?: LicenseType;
}

const useMarketplaceAgreementAssetCount = ({
  hydratedCount,
  hydratedMaxCount,
  licenseType,
}: UseMarketplaceAgreementAssetCountParams) => {
  const isMarketplaceSale = licenseType === LicenseType.MarketplaceSale;

  return {
    assetCount: isMarketplaceSale ? (hydratedCount ?? undefined) : undefined,
    maxAssetCount: isMarketplaceSale ? (hydratedMaxCount ?? undefined) : undefined,
    isError: false,
    isPending: false,
  };
};

export default useMarketplaceAgreementAssetCount;
