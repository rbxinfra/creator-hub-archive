import { queryOptions, type QueryClient } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-develop';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const getDevelopClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV1ServiceBasePath('develop'),
  credentials: 'include',
  enableMrRouter: true,
});

const sortAssetIds = (assetIds: readonly number[]) =>
  [...assetIds].sort((left, right) => left - right);

export const getUniverseIconQueryKey = (universeId: number) =>
  ['gameDetails', 'universeIcon', universeId] as const;

export const getPlaceImageMediaQueryKey = (placeId: number) =>
  ['gameDetails', 'placeImageMedia', placeId] as const;

export const getAssetNamesQueryKey = (assetIds: readonly number[]) =>
  ['gameDetails', 'assetNames', sortAssetIds(assetIds)] as const;

/** `null` when the universe is still on an auto-generated icon. */
export const getUniverseIconQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getUniverseIconQueryKey(universeId),
    queryFn: async () => {
      const { data, error, response } = await getDevelopClient().GET(
        '/v1/universes/{universeId}/icon',
        { params: { path: { universeId } } },
      );
      if (error) {
        throw createQueryError('Failed to fetch universe icon.', error, response);
      }
      return data?.imageId ?? null;
    },
  });

export const getPlaceImageMediaQueryOptions = (placeId: number) =>
  queryOptions({
    queryKey: getPlaceImageMediaQueryKey(placeId),
    queryFn: async () => {
      const { data, error, response } = await getDevelopClient().GET('/v1/places/{placeId}/media', {
        params: { path: { placeId } },
      });
      if (error) {
        throw createQueryError('Failed to fetch place media.', error, response);
      }
      return (data?.data ?? []).flatMap((item) =>
        item.assetType === 'Image' && item.imageId != null ? [item.imageId] : [],
      );
    },
  });

export const getAssetNamesQueryOptions = (assetIds: readonly number[]) => {
  const sortedAssetIds = sortAssetIds(assetIds);
  return queryOptions({
    queryKey: getAssetNamesQueryKey(sortedAssetIds),
    queryFn: async () => {
      const { data, error, response } = await getDevelopClient().GET('/v1/assets', {
        params: { query: { assetIds: sortedAssetIds } },
      });
      if (error) {
        throw createQueryError('Failed to fetch asset details.', error, response);
      }
      const names = new Map<number, string>();
      (data?.data ?? []).forEach((asset) => {
        if (asset.id != null && asset.name != null) {
          names.set(asset.id, asset.name);
        }
      });
      return names;
    },
  });
};

const FulfilledIconAssetId = 501;
const FulfilledThumbnailAssetId = 601;

/** Seeds a custom icon and thumbnail so tests render the fulfilled publishing state. */
export const seedFulfilledGameDetailsMedia = (
  queryClient: QueryClient,
  universeId: number,
  placeId: number,
) => {
  const assetIds = [FulfilledIconAssetId, FulfilledThumbnailAssetId];
  queryClient.setQueryData(getUniverseIconQueryKey(universeId), FulfilledIconAssetId);
  queryClient.setQueryData(getPlaceImageMediaQueryKey(placeId), [FulfilledThumbnailAssetId]);
  queryClient.setQueryData(
    getAssetNamesQueryKey(assetIds),
    new Map<number, string>([
      [FulfilledIconAssetId, 'custom-icon.png'],
      [FulfilledThumbnailAssetId, 'custom-thumb.png'],
    ]),
  );
};
