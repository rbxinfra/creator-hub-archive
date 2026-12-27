import {
  CollectibleItemType,
  ItemTargetType,
  ProductSaleStatus,
  ResaleRestriction,
} from '@rbx/client-marketplace-items-api/v1';
import { AssetThumbnailSize, BundleThumbnailSize, ThumbnailTypes } from '@rbx/thumbnails';
import type { CreatorType } from '@modules/miscellaneous/common';
import { getCreatorDisplayName, normalizeCreatorType } from '../../utils/creatorName';
import type { CollectibleMatchItemDetails } from '../hooks/useCollectibleMatchItemDetails';

export interface CollectibleMatchPresentation {
  creatorName: string;
  creatorType?: CreatorType;
  creatorDisplayName: string;
  creatorHasVerifiedBadge: boolean;
  description?: string;
  isBundle: boolean;
  isLimited: boolean;
  isResellAllowed: boolean;
  name?: string;
  price?: number | null;
  size: AssetThumbnailSize | BundleThumbnailSize;
  targetId?: number;
  thumbnailAlt: string;
  thumbnailTargetId: number;
  type: ThumbnailTypes;
}

/**
 * The generated `ProductSaleStatus` members are named `NUMBER_0`…`NUMBER_4` because the OpenAPI
 * schema declares `enum: [0, 1, 2, 3, 4]` with no names for the generator to use. The meanings
 * come from the service enum in `Roblox/catalog-core`,
 * `Roblox.Catalog.Api/Enums/Hydration/ProductSaleStatus.cs`.
 */
const MarketplaceSaleStatus = {
  Invalid: ProductSaleStatus.NUMBER_0,
  Draft: ProductSaleStatus.NUMBER_1,
  OffSale: ProductSaleStatus.NUMBER_2,
  OnSale: ProductSaleStatus.NUMBER_3,
  PendingSale: ProductSaleStatus.NUMBER_4,
} as const;

const isMarketplaceProductOnSale = (
  productSaleStatus: ProductSaleStatus | undefined,
): boolean | undefined => {
  switch (productSaleStatus) {
    case MarketplaceSaleStatus.OnSale:
      return true;
    case MarketplaceSaleStatus.Draft:
    case MarketplaceSaleStatus.OffSale:
    case MarketplaceSaleStatus.PendingSale:
      return false;
    // `Invalid` is the zero value the service sends when the status was never populated, which is
    // the same case this resolver exists to handle. Report it as unknown so Catalog still gets a
    // turn instead of labelling an unset status as off sale.
    case MarketplaceSaleStatus.Invalid:
    case undefined:
    default:
      return undefined;
  }
};

/**
 * Sale status lives on Marketplace collectibles. Catalog `isOffSale` is optional enrichment and is
 * often omitted, which previously left the analytics table with a dash next to a populated name.
 */
export const getCollectibleIsOnSale = (
  details: CollectibleMatchItemDetails,
): boolean | undefined => {
  const marketplaceIsOnSale = isMarketplaceProductOnSale(details.collectible.productSaleStatus);
  if (marketplaceIsOnSale != null) {
    return marketplaceIsOnSale;
  }

  if (details.catalogItem?.isOffSale != null) {
    return !details.catalogItem.isOffSale;
  }

  return undefined;
};

/**
 * Resolves the values shared by Collectible table rows and content tiles.
 * Marketplace is the primary source because it is required for Collectible hydration; Catalog is
 * optional enrichment and therefore only supplies fallbacks or fields Marketplace does not expose.
 */
export const getCollectibleMatchPresentation = (
  details: CollectibleMatchItemDetails,
  candidateCreatorType?: string | number,
  indexedPriceRobux?: number | null,
): CollectibleMatchPresentation => {
  const { catalogItem, collectible } = details;
  const creatorName = collectible.creatorName ?? catalogItem?.creatorName ?? '';
  const creatorType =
    normalizeCreatorType(catalogItem?.creatorType) ??
    normalizeCreatorType(collectible.creatorType ?? undefined) ??
    normalizeCreatorType(candidateCreatorType);
  const isBundle =
    collectible.itemTargetType === ItemTargetType.NUMBER_2 ||
    (collectible.itemTargetType == null && catalogItem?.itemType === 2);
  const name = collectible.name ?? catalogItem?.name;
  const targetId = collectible.itemTargetId ?? catalogItem?.id;

  return {
    creatorName,
    creatorType,
    creatorDisplayName: getCreatorDisplayName(creatorType, creatorName),
    creatorHasVerifiedBadge:
      collectible.creatorHasVerifiedBadge ?? catalogItem?.creatorHasVerifiedBadge ?? false,
    description: catalogItem?.description,
    isBundle,
    isLimited: collectible.itemType === CollectibleItemType.NUMBER_1,
    isResellAllowed: collectible.resaleRestriction === ResaleRestriction.NUMBER_1,
    name,
    price:
      indexedPriceRobux !== undefined
        ? indexedPriceRobux
        : (collectible.price ?? catalogItem?.price),
    size: isBundle ? BundleThumbnailSize._150x150 : AssetThumbnailSize._50x50,
    targetId,
    thumbnailAlt: name ?? '',
    thumbnailTargetId: targetId ?? 0,
    type: isBundle ? ThumbnailTypes.bundleThumbnail : ThumbnailTypes.assetThumbnail,
  };
};
