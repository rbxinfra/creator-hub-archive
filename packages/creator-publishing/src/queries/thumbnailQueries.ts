import { queryOptions, skipToken } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-thumbnails';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

export const MaxGameThumbnails = 10;

const getThumbnailsClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV1ServiceBasePath('thumbnails'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getGameIconQueryKey = (universeId: number) =>
  ['thumbnail', 'gameIcon', universeId] as const;

export const getGameThumbnailQueryKey = (universeId: number) =>
  ['thumbnail', 'gameThumbnail', universeId] as const;

export const getGameIconQueryOptions = (universeId: number) => {
  return queryOptions({
    queryKey: getGameIconQueryKey(universeId),
    queryFn: async () => {
      const { data, error, response } = await getThumbnailsClient().GET('/v1/games/icons', {
        params: {
          query: {
            universeIds: [universeId],
            size: '512x512',
            format: 'Webp',
            returnPolicy: 'PlaceHolder',
          },
        },
      });
      if (error) {
        throw createQueryError('Failed to fetch game icon.', error, response);
      }
      return data?.data?.[0]?.imageUrl;
    },
  });
};

export const getGameThumbnailQueryOptions = (universeId: number) => {
  return queryOptions({
    queryKey: getGameThumbnailQueryKey(universeId),
    queryFn: async () => {
      const { data, error, response } = await getThumbnailsClient().GET(
        '/v1/games/multiget/thumbnails',
        {
          params: {
            query: {
              universeIds: [universeId],
              size: '576x324',
              format: 'Webp',
              countPerUniverse: MaxGameThumbnails,
              defaults: false,
            },
          },
        },
      );

      if (error) {
        throw createQueryError('Failed to fetch game thumbnail.', error, response);
      }

      const thumbnails = data?.data?.[0]?.thumbnails ?? [];
      return {
        imageUrl: thumbnails[0]?.imageUrl,
        thumbnailIds: thumbnails
          .map(({ targetId }) => targetId)
          .filter((thumbnailId): thumbnailId is number => thumbnailId !== undefined),
      };
    },
  });
};

export const getAvatarHeadshotsQueryKey = (userIds: Array<number>) =>
  ['userProfiles', 'avatarHeadshots', userIds] as const;

export const getAvatarHeadshotsQueryOptions = (userIds: Array<number>) =>
  queryOptions({
    queryKey: getAvatarHeadshotsQueryKey(userIds),
    queryFn:
      userIds.length > 0
        ? async () => {
            const { data, error, response } = await getThumbnailsClient().GET(
              '/v1/users/avatar-headshot',
              {
                params: {
                  query: { userIds, size: '150x150', format: 'Webp', isCircular: 'true' },
                },
              },
            );
            if (error) {
              throw createQueryError('Failed to fetch avatar headshots.', error, response);
            }
            return data;
          }
        : skipToken,
  });
