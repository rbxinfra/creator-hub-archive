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

export default function isEligibleForMarketplaceShareLink(creation: CreationData): boolean {
  return (
    creation.bundleModerationStatus === ModerationStatus.NUMBER_3 &&
    !creation.isDelisted &&
    !creation.isArchived &&
    MARKETPLACE_SALE_LOCATION_TYPES.has(creation.saleLocationType)
  );
}
