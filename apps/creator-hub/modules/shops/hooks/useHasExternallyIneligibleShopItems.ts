import {
  ExternalEligibility,
  type GetShopConfigResponse,
  type GetShopFeatureEligibilityResponse,
} from '@rbx/client-shops-api/v1';
import { useGetCreatorShopConfig } from '../queries/useGetCreatorShopConfig';
import { useGetShopFeatureEligibility } from '../queries/useGetShopFeatureEligibility';

const selectIsProcessReceiptEnabled = ({
  isProcessReceiptEnabled,
}: GetShopFeatureEligibilityResponse): boolean => isProcessReceiptEnabled === true;

const selectHasExternallyIneligibleShopItems = ({
  outOfExperienceSummary,
}: GetShopConfigResponse): boolean =>
  outOfExperienceSummary.externalEligibility === ExternalEligibility.Ineligible;

export function useHasExternallyIneligibleShopItems(shopId: number | undefined): boolean {
  const { data: isProcessReceiptEnabled = false } = useGetShopFeatureEligibility({
    select: selectIsProcessReceiptEnabled,
  });
  const { data: hasExternallyIneligibleShopItems = false } = useGetCreatorShopConfig(shopId, {
    select: selectHasExternallyIneligibleShopItems,
  });

  return isProcessReceiptEnabled && hasExternallyIneligibleShopItems;
}
