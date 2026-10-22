import {
  RobloxItemConfigurationApiMarketplaceItemModerationStatusEnum as ModerationStatus,
  RobloxItemConfigurationApiModelsMarketplaceItemSaleLocationSaleLocationTypeEnum as SaleLocationType,
} from '@rbx/client-itemconfiguration/v1';
import type CreationData from '../../common/interfaces/CreationData';

const MARKETPLACE_SALE_LOCATION_TYPES: ReadonlySet<SaleLocationType | undefined> = new Set([
  SaleLocationType.NUMBER_1, // Marketplace and all experiences
  SaleLocationType.NUMBER_3, // Marketplace only
  SaleLocationType.NUMBER_4, // Marketplace and experiences by ID
]);

export type TMarketplaceShareLinkItemStatus = {
  moderationStatus: ModerationStatus | undefined;
  isDelisted: boolean | undefined;
  saleLocationType: SaleLocationType | undefined;
};

export function hasMarketplaceShareLinkStatus({
  moderationStatus,
  isDelisted,
  saleLocationType,
}: TMarketplaceShareLinkItemStatus): boolean {
  return (
    moderationStatus === ModerationStatus.NUMBER_3 &&
    !isDelisted &&
    MARKETPLACE_SALE_LOCATION_TYPES.has(saleLocationType)
  );
}

export default function isEligibleForMarketplaceShareLink(creation: CreationData): boolean {
  return (
    !creation.isArchived &&
    creation.price !== 0 &&
    hasMarketplaceShareLinkStatus({
      moderationStatus: creation.bundleModerationStatus,
      isDelisted: creation.isDelisted,
      saleLocationType: creation.saleLocationType,
    })
  );
}
