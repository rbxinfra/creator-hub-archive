import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getUniverseConfigurationQueryOptions,
  getUpdateUniverseConfigurationMutationOptions,
} from '../../queries/developQueries';
import {
  getExperienceGenreQueryOptions,
  getUpdateExperienceGenreMutationOptions,
} from '../../queries/experienceGenreQueries';
import getConfigureUniverseErrorTranslationKey from '../game-details/configureUniverseErrorUtils';
import {
  getExperienceGenreValue,
  type TExperienceGenre,
  type TExperienceSubgenre,
} from '../game-details/experienceGenres';

export type TGameDetailsFields = {
  name: string;
  description: string;
  genre?: TExperienceGenre;
  subgenre?: TExperienceSubgenre;
};

type TSaveGameDetailsFieldsResult =
  | { status: 'success' }
  /** `submissionErrorKey` is in `CreatorDashboard.Creations`. */
  | { status: 'failure'; submissionErrorKey: string };

export const getGameDetailsFieldChanges = (
  values: TGameDetailsFields,
  saved: TGameDetailsFields,
) => ({
  hasDetailsChanged: values.name !== saved.name || values.description !== saved.description,
  // An unset genre is a lookup that has not landed, not the creator clearing a saved genre.
  hasGenreChanged:
    values.genre !== undefined &&
    (values.genre !== saved.genre || values.subgenre !== saved.subgenre),
});

type TUseSaveGameDetailsFieldsOptions = TGameDetailsFields & {
  universeId: number;
  rootPlaceId: number;
};

/** Writes the changed name, description and genre and updates their caches, with no UI effects. */
const useSaveGameDetailsFields = ({
  universeId,
  rootPlaceId,
  name,
  description,
  genre,
  subgenre,
}: TUseSaveGameDetailsFieldsOptions) => {
  const queryClient = useQueryClient();
  const { mutateAsync: updateGameDetails, isPending: isUpdateGameDetailsPending } = useMutation(
    getUpdateUniverseConfigurationMutationOptions(universeId, rootPlaceId),
  );
  const { mutateAsync: updateExperienceGenre, isPending: isUpdateExperienceGenrePending } =
    useMutation(getUpdateExperienceGenreMutationOptions(universeId));

  const save = useCallback(
    async (values: TGameDetailsFields): Promise<TSaveGameDetailsFieldsResult> => {
      const { hasDetailsChanged, hasGenreChanged } = getGameDetailsFieldChanges(values, {
        name,
        description,
        genre,
        subgenre,
      });
      const options = { name: values.name, description: values.description };
      const genreValue = getExperienceGenreValue(values.genre, values.subgenre);

      // The two writes hit different services, so there is no transaction to roll back into.
      // Issue them together instead of chaining them, and commit each result on its own so a
      // failure on one side neither blocks nor hides what the other side saved. Untouched fields
      // are skipped entirely so a save never rewrites a value the creator did not edit.
      const [detailsResult, genreResult] = await Promise.allSettled([
        hasDetailsChanged ? updateGameDetails(options) : undefined,
        hasGenreChanged ? updateExperienceGenre(genreValue) : undefined,
      ]);

      if (hasDetailsChanged && detailsResult.status === 'fulfilled') {
        queryClient.setQueryData(
          getUniverseConfigurationQueryOptions(universeId, rootPlaceId).queryKey,
          (current) => ({
            ...detailsResult.value,
            ...options,
            privacyType: current?.privacyType,
          }),
        );
      }
      if (hasGenreChanged && genreResult.status === 'fulfilled') {
        // Merge rather than replace: the update response only carries the details it was asked
        // for, and anything it omits is still accurate from the fetch that seeded the cache.
        queryClient.setQueryData(
          getExperienceGenreQueryOptions(universeId).queryKey,
          (previous) => ({
            ...previous,
            ...genreResult.value,
            genre: genreValue,
            details: { ...previous?.details, ...genreResult.value?.details },
          }),
        );
      }

      const failure = [detailsResult, genreResult].find(
        (result): result is PromiseRejectedResult => result.status === 'rejected',
      );
      return failure === undefined
        ? { status: 'success' }
        : {
            status: 'failure',
            submissionErrorKey: getConfigureUniverseErrorTranslationKey(failure.reason),
          };
    },
    [
      description,
      genre,
      name,
      queryClient,
      rootPlaceId,
      subgenre,
      universeId,
      updateExperienceGenre,
      updateGameDetails,
    ],
  );

  return { save, isSaving: isUpdateGameDetailsPending || isUpdateExperienceGenrePending };
};

export default useSaveGameDetailsFields;
