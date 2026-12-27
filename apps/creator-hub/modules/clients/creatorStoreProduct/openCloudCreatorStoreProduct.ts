import {
  RobloxMarketplaceFiatSharedV1Beta1ProductType as ProductType,
  RobloxPaymentsSharedV1ProductNamespace as ProductNamespace,
} from '@rbx/client-marketplace-fiat-service/v1';
import type { CreatorStoreProductRestrictionsEnum } from '@rbx/client-open-cloud/v2';
import type { CreatorStoreProduct, Decimal, Money as OpenCloudMoney } from '../openCloudV2';
import { getCreatorStoreProduct, upsertCreatorStoreProduct } from '../openCloudV2';

export type { CreatorStoreProduct } from '../openCloudV2';
export type CreatorStoreProductRestriction = CreatorStoreProductRestrictionsEnum;

// As wide as the proto `IMoney` this used to be, so MarketplaceFiatService amounts (whose fields
// are nullable) are still accepted.
export type Money = {
  currencyCode?: OpenCloudMoney['currencyCode'] | null;
  quantity?: { [K in keyof Decimal]?: Decimal[K] | null };
};

const toOpenCloudMoney = ({ currencyCode, quantity }: Money): OpenCloudMoney => ({
  currencyCode: currencyCode ?? undefined,
  quantity: quantity && {
    significand: quantity.significand ?? undefined,
    exponent: quantity.exponent ?? undefined,
  },
});

const createCreatorStoreProductPath = (assetId: string, productType: ProductType) => {
  return `${ProductNamespace.CreatorMarketplaceAsset}-${productType}-${assetId}`;
};

// Open Cloud encodes 64-bit `significand` values as JSON strings, so normalize them to the numbers
// the generated types (and MarketplaceFiatService's BasePriceMapping) expect. Proto3 JSON can also
// omit `false` booleans, which the old protobuf client read as `false`, so default them the same way.
const normalizeProduct = (product: CreatorStoreProduct): CreatorStoreProduct => {
  for (const price of [product.basePrice, product.purchasePrice]) {
    if (price?.quantity?.significand) {
      // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- typed as a number, but is a string at runtime
      price.quantity.significand = Number(price.quantity.significand);
    }
  }
  return {
    ...product,
    published: product.published ?? false,
    purchasable: product.purchasable ?? false,
  };
};

class OpenCloudCreatorStoreProductClient {
  async configureProduct(
    assetId: string,
    published: boolean,
    productType: ProductType,
    basePrice?: Money,
  ): Promise<CreatorStoreProduct> {
    let partialCreatorStoreProductWithAssetId: Pick<
      CreatorStoreProduct,
      | 'modelAssetId'
      | 'pluginAssetId'
      | 'decalAssetId'
      | 'meshPartAssetId'
      | 'audioAssetId'
      | 'videoAssetId'
    >;
    // oxlint-disable-next-line typescript/switch-exhaustiveness-check -- other product types are rejected below
    switch (productType) {
      case ProductType.Audio:
        partialCreatorStoreProductWithAssetId = { audioAssetId: assetId };
        break;
      case ProductType.Decal:
        partialCreatorStoreProductWithAssetId = { decalAssetId: assetId };
        break;
      case ProductType.MeshPart:
        partialCreatorStoreProductWithAssetId = { meshPartAssetId: assetId };
        break;
      case ProductType.Model:
        partialCreatorStoreProductWithAssetId = { modelAssetId: assetId };
        break;
      case ProductType.Plugin:
        partialCreatorStoreProductWithAssetId = { pluginAssetId: assetId };
        break;
      case ProductType.Video:
        partialCreatorStoreProductWithAssetId = { videoAssetId: assetId };
        break;
      default:
        throw new Error(
          `ProductType ${productType} for assetId: ${assetId} is not a valid fiat ProductType`,
        );
    }
    const fiatProductKey = createCreatorStoreProductPath(assetId, productType);
    const updatedCreatorStoreProduct = await upsertCreatorStoreProduct(fiatProductKey, {
      ...partialCreatorStoreProductWithAssetId,
      basePrice: basePrice && toOpenCloudMoney(basePrice),
      published,
    });
    return normalizeProduct(updatedCreatorStoreProduct);
  }

  async getProduct(assetId: string, productType: ProductType): Promise<CreatorStoreProduct> {
    const fiatProductKey = createCreatorStoreProductPath(assetId, productType);
    return normalizeProduct(await getCreatorStoreProduct(fiatProductKey));
  }
}

const openCloudCreatorStoreProductClient = new OpenCloudCreatorStoreProductClient();
export default openCloudCreatorStoreProductClient;
