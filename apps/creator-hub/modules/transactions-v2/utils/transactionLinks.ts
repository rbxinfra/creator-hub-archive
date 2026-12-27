import { ProductType, ThumbnailTargetType } from '@rbx/client-transaction-history-api/v1';
import {
  getBundleUrl,
  getCatalogUrl,
  getDeveloperProductUrl,
  getGameDetailsUrl,
  getGamePassUrl,
  getGroupUrl,
  getUserUrl,
} from '@modules/miscellaneous/urls/www';
import type {
  TransactionLocation,
  TransactionSource,
  TransactionSourceKind,
  TransactionThumbnailTarget,
  VirtualTransaction,
} from '../types';
import { parseThumbnailTargetId } from './transactionThumbnails';

/** Root place IDs keyed by universe ID, for linking `experience` sources. */
export type ExperienceRootPlaceIds = ReadonlyMap<number, number>;

export type LinkedTransaction = Pick<VirtualTransaction, 'product' | 'thumbnail' | 'location'>;

const SourceUrls: Record<
  TransactionSourceKind,
  (id: number, experienceRootPlaceIds?: ExperienceRootPlaceIds) => string | undefined
> = {
  user: getUserUrl,
  group: getGroupUrl,
  experience: (id, experienceRootPlaceIds) => {
    const rootPlaceId = experienceRootPlaceIds?.get(id);
    return rootPlaceId === undefined ? undefined : getGameDetailsUrl(rootPlaceId);
  },
  platform: () => undefined,
  beneficiary: () => undefined,
  unknown: () => undefined,
};

export const getSourceUrl = (
  source: TransactionSource,
  experienceRootPlaceIds?: ExperienceRootPlaceIds,
): string | undefined => {
  const id = parseThumbnailTargetId(source.id);
  return id === undefined ? undefined : SourceUrls[source.kind](id, experienceRootPlaceIds);
};

export const getLocationUrl = (location: TransactionLocation | undefined): string | undefined => {
  const rootPlaceId = parseThumbnailTargetId(location?.rootPlaceId);
  return rootPlaceId === undefined ? undefined : getGameDetailsUrl(rootPlaceId);
};

const getCollectibleUrl = (target: TransactionThumbnailTarget | undefined): string | undefined => {
  if (target?.id === undefined) {
    return undefined;
  }
  if (target.type === ThumbnailTargetType.Asset) {
    return getCatalogUrl(target.id);
  }
  if (target.type === ThumbnailTargetType.Bundle) {
    return getBundleUrl(target.id);
  }
  return undefined;
};

const withProductId =
  (getUrl: (id: number) => string) =>
  ({ product }: LinkedTransaction): string | undefined => {
    const id = parseThumbnailTargetId(product?.id);
    return id === undefined ? undefined : getUrl(id);
  };

const getProductExperienceUrl = ({ location }: LinkedTransaction) => getLocationUrl(location);

// `product.id` is the developer product ID; the page takes `product.productId`, which THA sets only
// for live-resolved products. Rows without it keep the experience link.
const getProductDeveloperProductUrl = (transaction: LinkedTransaction): string | undefined => {
  const universeId = parseThumbnailTargetId(transaction.location?.id);
  const productId = parseThumbnailTargetId(transaction.product?.productId);
  return universeId === undefined || productId === undefined
    ? getProductExperienceUrl(transaction)
    : getDeveloperProductUrl(universeId, productId);
};

const getProductCollectibleUrl = ({ thumbnail }: LinkedTransaction) => getCollectibleUrl(thumbnail);

const getCatalogAssetUrl = withProductId(getCatalogUrl);

// Paid-access places arrive as assets with a Universe thumbnail; /catalog/{placeId} 404s.
// A root place alone is not the signal, since ordinary assets can carry a universe too.
const getAssetUrl = (transaction: LinkedTransaction): string | undefined =>
  transaction.thumbnail?.type === ThumbnailTargetType.Universe
    ? getLocationUrl(transaction.location)
    : getCatalogAssetUrl(transaction);

const ProductUrls: Record<ProductType, (transaction: LinkedTransaction) => string | undefined> = {
  [ProductType.Asset]: getAssetUrl,
  [ProductType.Bundle]: withProductId(getBundleUrl),
  [ProductType.GamePass]: withProductId(getGamePassUrl),
  [ProductType.DeveloperProduct]: getProductDeveloperProductUrl,
  // These have no page of their own; roblox.com links them to their experience.
  [ProductType.PrivateServer]: getProductExperienceUrl,
  [ProductType.DeveloperSubscription]: getProductExperienceUrl,
  // Collectible product IDs are UUIDs; the thumbnail target names the catalog item.
  [ProductType.CollectibleItem]: getProductCollectibleUrl,
  [ProductType.CollectibleItemInstance]: getProductCollectibleUrl,
};

export const getProductUrl = (transaction: LinkedTransaction): string | undefined => {
  const type = transaction.product?.type;
  return type === undefined ? undefined : ProductUrls[type](transaction);
};
