import { mutationOptions, queryOptions, type QueryClient } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-develop';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import { releaseTypeToAudiences, type TAudience } from '../Publishing/utils/audienceUtils';
import {
  getUniverseAudienceReachQueryOptions,
  markAudienceReachRated,
  pollAudienceReachUntilRated,
} from './coreContentQueries';
import createQueryError from './utils/createQueryError';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';
import {
  getAudienceMutationRetryOptions,
  getPublishingMutationRetryOptions,
} from './utils/publishingRetry';

const getDevelopClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV1ServiceBasePath('develop'),
  credentials: 'include',
  enableMrRouter: true,
});

const UniverseConfigurationQueryKey = 'universeConfiguration';

export const universeConfigurationQueryKeys = {
  byUniverse: (universeId: number) => [UniverseConfigurationQueryKey, universeId] as const,
  byUniverseAndRootPlace: (universeId: number, rootPlaceId: number) =>
    [UniverseConfigurationQueryKey, universeId, rootPlaceId] as const,
};

export const getUniverseConfigurationQueryOptions = (universeId: number, rootPlaceId: number) => {
  return queryOptions({
    queryKey: universeConfigurationQueryKeys.byUniverseAndRootPlace(universeId, rootPlaceId),
    queryFn: async () => {
      const client = getDevelopClient();
      const { data, error, response } = await client.GET(
        '/v2/universes/{universeId}/configuration',
        {
          params: { path: { universeId } },
          headers: { 'Roblox-Place-Id': rootPlaceId.toString() },
        },
      );
      if (error) {
        throw createQueryError('Failed to fetch universe configuration.', error, response);
      }
      if (!data) {
        return data;
      }
      let privacyType: string | undefined;
      if (data.audiences == null || data.audiences.length === 0) {
        try {
          const legacy = await client.GET('/v1/universes/{universeId}/configuration', {
            params: { path: { universeId } },
          });
          if (legacy && !legacy.error) {
            privacyType = legacy.data?.privacyType;
          }
        } catch {
          privacyType = undefined;
        }
      }
      return { ...data, privacyType };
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
  const response = await getDevelopClient().PATCH('/v2/universes/{universeId}/configuration', {
    params: { path: { universeId } },
    headers: { 'Roblox-Place-Id': rootPlaceId.toString() },
    body: { audiences, name, description },
  });
  if (response.error !== undefined) {
    throw createQueryError(
      'Failed to update universe configuration',
      response.error,
      response.response,
    );
  }
  if (!response.data) {
    throw new Error('Failed to update universe configuration');
  }
  return response.data;
};

export const getPlaytestersQueryKey = (universeId: number) =>
  ['universePlaytesters', universeId] as const;

export const getPlaytesterEligibilityQueryKey = (universeId: number, candidateIds: number[]) =>
  ['universePlaytesterEligibility', universeId, candidateIds] as const;

export const getPlaytesterEligibilityQueryOptions = (
  universeId: number,
  candidateIds: number[],
) => {
  return queryOptions({
    queryKey: getPlaytesterEligibilityQueryKey(universeId, candidateIds),
    enabled: candidateIds.length > 0,
    queryFn: async () => {
      const { data, error, response } = await getDevelopClient().POST(
        '/v1/universes/{universeId}/configuration/playtesters/eligibility',
        {
          params: { path: { universeId } },
          body: { playtesters: candidateIds },
        },
      );
      if (error) {
        throw createQueryError('Failed to fetch playtester eligibility.', error, response);
      }
      return data;
    },
  });
};

export const getPlaytestersQueryOptions = (universeId: number) => {
  return queryOptions({
    queryKey: getPlaytestersQueryKey(universeId),
    queryFn: async () => {
      const { data, error, response } = await getDevelopClient().GET(
        '/v1/universes/{universeId}/configuration/playtesters',
        {
          params: { path: { universeId } },
        },
      );
      if (error) {
        throw createQueryError('Failed to fetch playtesters.', error, response);
      }
      return data;
    },
  });
};

const addPlaytestersFn = async ({
  universeId,
  playtesters,
}: {
  universeId: number;
  playtesters: number[];
}) => {
  const { data, error } = await getDevelopClient().POST(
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
  const { data, error } = await getDevelopClient().DELETE(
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
    // Retrying the same audience assignment is safe if a 500 follows a committed update.
    ...getAudienceMutationRetryOptions(),
    mutationFn: async (audiences: TAudience[]) =>
      updateUniverseConfigurationFn({ universeId, rootPlaceId, audiences }),
  });
};

const activateUniverseFn = async (universeId: number) => {
  const { error, response } = await getDevelopClient().POST('/v1/universes/{universeId}/activate', {
    params: { path: { universeId } },
  });
  if (error) {
    throw createQueryError('Failed to activate universe.', error, response);
  }
};

export const getActivateUniverseMutationOptions = (universeId: number) => {
  return mutationOptions({
    ...getPublishingMutationRetryOptions(),
    mutationFn: async () => activateUniverseFn(universeId),
  });
};

export const refreshAudienceReach = async (
  queryClient: QueryClient,
  universeId: number,
  rootPlaceId: number,
  { hasSubmittedRating = false }: { hasSubmittedRating?: boolean } = {},
) => {
  try {
    const reach = await queryClient.fetchQuery({
      ...getUniverseAudienceReachQueryOptions(universeId),
      staleTime: 0,
    });
    // Ratings are assigned asynchronously, so keep a just-submitted rating until reach has it.
    if (hasSubmittedRating && reach.contentMaturity.isUnrated) {
      const previousReach = await markAudienceReachRated(queryClient, universeId);
      void pollAudienceReachUntilRated(queryClient, universeId, previousReach);
    }
  } catch {
    // A failed refresh must not block the transition.
  }
  queryClient.setQueryData(
    getUniverseConfigurationQueryOptions(universeId, rootPlaceId).queryKey,
    (universeConfiguration) =>
      universeConfiguration && {
        ...universeConfiguration,
        audiences: releaseTypeToAudiences('Public'),
      },
  );
  // Query notifications are timers. Wait so status mounts with the new reach already applied.
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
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

export const deleteGameThumbnails = async (universeId: number, thumbnailIds: number[]) => {
  await Promise.all(
    thumbnailIds.map(async (thumbnailId) => {
      const { error } = await getDevelopClient().DELETE(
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
