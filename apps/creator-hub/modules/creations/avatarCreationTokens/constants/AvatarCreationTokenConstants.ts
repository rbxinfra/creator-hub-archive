import type { Asset } from '@modules/miscellaneous/common';
import type { AvatarCreationTokenPricingPolicy } from '@modules/react-query/openCloudAvatarCreationTokens/openCloudAvatarCreationTokensRequests';
import {
  ACCESSORY_ASSET_TYPES,
  BundleType,
  CLOTHING_ASSET_TYPES,
  MAKEUP_ASSET_TYPES,
} from '../../avatarItem/constants/avatarItemConstants';

export type TAvatarCreationToken = {
  displayInformation: TAvatarCreationTokenDisplayInformation;
  saleInformation: TAvatarCreationTokenSaleInformation;
};

export const DefaultAvatarCreationToken: TAvatarCreationToken = {
  displayInformation: {
    name: '',
    description: '',
    itemType: null,
    makeupAssetTypes: [],
  },
  saleInformation: {
    priceOffset: undefined,
    minimumPrice: undefined,
  },
};

export type TAvatarCreationTokenItemTypeSaleInformation = {
  priceOffset: number | undefined;
  minimumPrice: number | undefined;
};

export type TAvatarCreationTokenSaleInformation = {
  priceOffset: number | undefined;
  minimumPrice: number | undefined;
  /**
   * Per item type pricing, keyed by `String(itemType)`. Item types missing from
   * the map fall back to the shared `priceOffset` and `minimumPrice` above.
   */
  itemTypeOverrides?: Record<string, TAvatarCreationTokenItemTypeSaleInformation>;
};

/** Floor and configured price for one of the item types a token is created for. */
export type TItemTypePricing = {
  itemType: Asset | BundleType;
  priceFloor: number | undefined;
  priceOffset: number | undefined;
  minimumPrice: number | undefined;
};

/**
 * Sentinel selected in the item type dropdown to create one token per checked
 * makeup type. It is not a real asset type and is never sent to Open Cloud.
 */
export const MakeupGroup = 'MakeupGroup';

export type TTokenItemType = Asset | BundleType | typeof MakeupGroup;

export type TAvatarCreationTokenDisplayInformation = {
  name: string;
  description: string;
  itemType: TTokenItemType | null;
  makeupAssetTypes: Asset[];
};

export type TItemTypeMetadata = {
  displayName: string;
};

export type TTokenCategory = {
  key: string;
  nameKey: string;
  subtypes: (Asset | BundleType)[];
};

/**
 * Category groupings for the token list, mirroring the Avatar Items menu.
 * Subtypes are filtered against the IEC-enabled item types before display.
 */
export const TokenCategories: TTokenCategory[] = [
  { key: 'Bodies', nameKey: 'Label.Bodies', subtypes: [BundleType.Body] },
  { key: 'Makeup', nameKey: 'Label.Makeup', subtypes: MAKEUP_ASSET_TYPES },
  { key: 'Clothing', nameKey: 'Label.Clothing', subtypes: CLOTHING_ASSET_TYPES },
  { key: 'Accessories', nameKey: 'Label.Accessories', subtypes: ACCESSORY_ASSET_TYPES },
];

export const defaultPricingPolicy: AvatarCreationTokenPricingPolicy = {};
