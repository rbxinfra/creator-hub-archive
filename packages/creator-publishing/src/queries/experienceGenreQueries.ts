import { mutationOptions, queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-experience-genre-service';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV2ServiceBasePath } from './utils/getBasePaths';

const GenreTaxonomyVersion = 1;

const getExperienceGenreClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV2ServiceBasePath('experience-genre-api'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getExperienceGenreQueryKey = (universeId: number) =>
  ['experienceGenre', universeId] as const;

export const fetchExperienceGenre = async (universeId: number) => {
  const { data, error, response } = await getExperienceGenreClient().GET(
    '/v1/Creator/ExperienceGenre',
    {
      params: {
        query: {
          universeId,
          genreTaxonomyVersion: GenreTaxonomyVersion,
          'responseOptions.includeUpdateLockExpirationTime': true,
        },
      },
    },
  );
  if (error !== undefined) {
    throw createQueryError('Failed to fetch experience genre.', error, response);
  }
  return data;
};

export const getExperienceGenreQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getExperienceGenreQueryKey(universeId),
    queryFn: async () => fetchExperienceGenre(universeId),
  });

export const updateExperienceGenre = async (universeId: number, genre: string) => {
  const { data, error } = await getExperienceGenreClient().POST('/v1/Creator/ExperienceGenre', {
    body: {
      universeId,
      genre,
      genreTaxonomyVersion: GenreTaxonomyVersion,
      // A successful update starts a new update lock, so ask for its expiration to keep the
      // cached genre in step with the GET payload instead of dropping the lock.
      responseOptions: { includeUpdateLockExpirationTime: true },
    },
  });
  if (error !== undefined) {
    throw new Error('Failed to update experience genre.', { cause: error });
  }
  return data;
};

export const getUpdateExperienceGenreMutationOptions = (universeId: number) =>
  mutationOptions({
    mutationFn: async (genre: string) => updateExperienceGenre(universeId, genre),
  });
