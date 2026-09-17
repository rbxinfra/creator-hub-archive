import { mutationOptions, queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-develop';
import type { TAudience } from '../Publishing/utils/audienceUtils';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const developClient = createFetchClient({
  baseUrl: getBEDEV1ServiceBasePath('develop'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getUniverseConfigurationQueryOptions = (universeId: number, rootPlaceId: number) => {
  return queryOptions({
    queryKey: ['universeConfiguration', universeId, rootPlaceId],
    queryFn: async () => {
      const { data, error } = await developClient.GET('/v2/universes/{universeId}/configuration', {
        params: { path: { universeId } },
        headers: { 'Roblox-Place-Id': rootPlaceId.toString() },
      });
      if (error) {
        throw new Error('Failed to fetch universe configuration.', { cause: error });
      }
      return data;
    },
  });
};

type TUpdateUniverseConfigurationProps = {
  universeId: number;
  rootPlaceId: number;
  name?: string;
  description?: string;
  audiences?: TAudience[];
};

const updateUniverseConfigurationFn = async ({
  universeId,
  rootPlaceId,
  name,
  description,
  audiences,
}: TUpdateUniverseConfigurationProps) => {
  const response = await developClient.PATCH('/v2/universes/{universeId}/configuration', {
    params: { path: { universeId } },
    headers: { 'Roblox-Place-Id': rootPlaceId.toString() },
    body: { audiences, name, description },
  });
  if (response.error !== undefined) {
    throw new Error('Failed to update universe configuration', { cause: response.error });
  }
  if (!response.data) {
    throw new Error('Failed to update universe configuration');
  }
  return response.data;
};

export const getPlaytestersQueryKey = (universeId: number) =>
  ['universePlaytesters', universeId] as const;

const fetchPlaytesters = async (universeId: number) => {
  const { data, error } = await developClient.GET(
    '/v1/universes/{universeId}/configuration/playtesters',
    {
      params: { path: { universeId } },
    },
  );
  if (error) {
    throw new Error('Failed to fetch playtesters.', { cause: error });
  }
  return data;
};

export const getPlaytestersQueryOptions = (universeId: number) => {
  return queryOptions({
    queryKey: getPlaytestersQueryKey(universeId),
    queryFn: async () => {
      const { data, error } = await developClient.GET(
        '/v1/universes/{universeId}/configuration/playtesters',
        {
          params: { path: { universeId } },
        },
      );
      if (error) {
        throw new Error('Failed to fetch playtesters.', { cause: error });
      }
      return data;
    },
  });
};

export const getRequiredPlaytestersQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getPlaytestersQueryKey(universeId),
    queryFn: async () => fetchPlaytesters(universeId),
  });

const addPlaytestersFn = async ({
  universeId,
  playtesters,
}: {
  universeId: number;
  playtesters: number[];
}) => {
  const { data, error } = await developClient.POST(
    '/v1/universes/{universeId}/configuration/playtesters',
    {
      params: { path: { universeId } },
      body: { playtesters },
    },
  );
  if (error) {
    throw new Error('Failed to add playtesters.', { cause: error });
  }
  return data;
};

export const getAddPlaytestersMutationOptions = (universeId: number) => {
  return mutationOptions({
    mutationFn: async (playtesters: number[]) => addPlaytestersFn({ universeId, playtesters }),
  });
};

const removePlaytestersFn = async ({
  universeId,
  playtesters,
}: {
  universeId: number;
  playtesters: number[];
}) => {
  const { data, error } = await developClient.DELETE(
    '/v1/universes/{universeId}/configuration/playtesters',
    {
      params: { path: { universeId } },
      body: { playtesters },
    },
  );
  if (error) {
    throw new Error('Failed to remove playtesters.', { cause: error });
  }
  return data;
};

export const getRemovePlaytestersMutationOptions = (universeId: number) => {
  return mutationOptions({
    mutationFn: async (playtesters: number[]) => removePlaytestersFn({ universeId, playtesters }),
  });
};

export const getUpdateUniverseAudienceMutationOptions = (
  universeId: number,
  rootPlaceId: number,
) => {
  return mutationOptions({
    mutationFn: async (audiences: TAudience[]) =>
      updateUniverseConfigurationFn({ universeId, rootPlaceId, audiences }),
  });
};

export const getUpdateUniverseConfigurationMutationOptions = (
  universeId: number,
  rootPlaceId: number,
) => {
  return mutationOptions({
    mutationFn: async ({ name, description }: { name: string; description: string }) =>
      updateUniverseConfigurationFn({ universeId, rootPlaceId, name, description }),
  });
};

export const getRevertGameIconMutationOptions = (universeId: number) => {
  return mutationOptions({
    mutationFn: async () => {
      const { error } = await developClient.POST('/v1/universes/{universeId}/icon', {
        params: { path: { universeId } },
        body: { iconType: 'Default' },
      });
      if (error) {
        throw new Error('Failed to revert game icon.', { cause: error });
      }
    },
  });
};

export const deleteGameThumbnails = async (universeId: number, thumbnailIds: number[]) => {
  await Promise.all(
    thumbnailIds.map(async (thumbnailId) => {
      const { error } = await developClient.DELETE(
        '/v1/universes/{universeId}/thumbnails/{thumbnailId}',
        {
          params: { path: { universeId, thumbnailId } },
        },
      );
      if (error) {
        throw new Error('Failed to delete game thumbnail.', { cause: error });
      }
    }),
  );
};

export const getRevertGameThumbnailsMutationOptions = (universeId: number) => {
  return mutationOptions({
    mutationFn: async (thumbnailIds: number[]) => {
      const { error: createError } = await developClient.POST(
        '/v1/universes/{universeId}/thumbnails/auto-generated',
        {
          params: { path: { universeId } },
        },
      );
      if (createError) {
        throw new Error('Failed to revert game thumbnail.', { cause: createError });
      }

      await deleteGameThumbnails(universeId, thumbnailIds);
    },
  });
};
