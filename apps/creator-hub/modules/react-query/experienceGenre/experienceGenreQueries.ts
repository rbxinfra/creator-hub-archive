import { skipToken, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type GenreType from '@modules/experience-genre/enums/GenreType';
import { getExperienceGenre, updateExperienceGenre } from './experienceGenreRequests';

export const getExperienceGenreQueryKey = (
  universeId?: number | null,
  genreTaxonomyVersion = 1,
  includeUpdateLockExpirationTime = true,
  includeCreatorSelectedGenre = true,
  includeNotifyGenreChange = true,
) =>
  [
    'experienceGenre',
    universeId,
    includeUpdateLockExpirationTime,
    genreTaxonomyVersion,
    includeUpdateLockExpirationTime,
    includeCreatorSelectedGenre,
    includeNotifyGenreChange,
  ] as const;

export function useGetExperienceGenre(
  universeId?: number | null,
  genreTaxonomyVersion = 1,
  includeUpdateLockExpirationTime = true,
  includeCreatorSelectedGenre = true,
  includeNotifyGenreChange = true,
) {
  return useQuery({
    queryKey: getExperienceGenreQueryKey(
      universeId,
      genreTaxonomyVersion,
      includeUpdateLockExpirationTime,
      includeCreatorSelectedGenre,
      includeNotifyGenreChange,
    ),
    queryFn: universeId
      ? () =>
          getExperienceGenre(
            universeId,
            genreTaxonomyVersion,
            includeUpdateLockExpirationTime,
            includeCreatorSelectedGenre,
            includeNotifyGenreChange,
          )
      : skipToken,
  });
}

type TUpdateExperienceGenreRequest = {
  universeId: number;
  genre: GenreType;
  experienceGenreTaxonomyVersion?: number;
  includeUpdateLockExpirationTime?: boolean;
};
export function useUpdateExperienceGenre() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      universeId,
      genre,
      experienceGenreTaxonomyVersion = 1,
      includeUpdateLockExpirationTime = true,
    }: TUpdateExperienceGenreRequest) => {
      return updateExperienceGenre(
        universeId,
        genre,
        experienceGenreTaxonomyVersion,
        includeUpdateLockExpirationTime,
      );
    },
    onSuccess: (_data, { universeId }) =>
      queryClient.invalidateQueries({ queryKey: getExperienceGenreQueryKey(universeId) }),
  });
}
