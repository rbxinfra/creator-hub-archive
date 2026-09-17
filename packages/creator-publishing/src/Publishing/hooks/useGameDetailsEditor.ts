import { useCallback, useEffect, useMemo, useState } from 'react';
import { useIsFetching, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getRevertGameIconMutationOptions,
  getRevertGameThumbnailsMutationOptions,
  getUniverseConfigurationQueryOptions,
  getUpdateUniverseConfigurationMutationOptions,
} from '../../queries/developQueries';
import {
  getExperienceGenreQueryOptions,
  getUpdateExperienceGenreMutationOptions,
} from '../../queries/experienceGenreQueries';
import {
  getUploadGameIconMutationOptions,
  getUploadGameThumbnailMutationOptions,
} from '../../queries/publishQueries';
import { getGameIconQueryKey, getGameThumbnailQueryKey } from '../../queries/thumbnailQueries';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
import { PublishingOperationStatus } from '../../telemetry/publishingEvents';
import getConfigureUniverseErrorTranslationKey from '../game-details/configureUniverseErrorUtils';
import {
  getExperienceGenreValue,
  type TExperienceGenre,
  type TExperienceSubgenre,
} from '../game-details/experienceGenres';
import type { TGameDetailsFromProps } from '../game-details/GameDetailsForm';
import { type TMediaError, validateImageFile } from '../game-details/mediaUpload';

type TStagedMediaChange = { type: 'upload'; file: File } | { type: 'revert' };

type TUseGameDetailsEditorOptions = {
  universeId: number;
  rootPlaceId: number;
  name: string;
  description: string;
  genre: TExperienceGenre | undefined;
  subgenre: TExperienceSubgenre | undefined;
  isGenreLocked: boolean | undefined;
  iconUrl: string | undefined;
  thumbnailUrl: string | undefined;
  thumbnailIds: number[];
  iconCreatorHubUrl: string;
  thumbnailCreatorHubUrl: string;
  onClose: VoidFunction;
  onSaveStarted: VoidFunction;
  onSaveCompleted: (status: TPublishingOperationStatus) => void;
  onSaveSucceeded: VoidFunction;
};

export type TGameDetailsEditor = {
  formProps: TGameDetailsFromProps;
  actions: {
    close: VoidFunction;
    reset: VoidFunction;
  };
};

const useGameDetailsEditor = ({
  universeId,
  rootPlaceId,
  name,
  description,
  genre,
  subgenre,
  isGenreLocked,
  iconUrl,
  thumbnailUrl,
  thumbnailIds,
  iconCreatorHubUrl,
  thumbnailCreatorHubUrl,
  onClose,
  onSaveStarted,
  onSaveCompleted,
  onSaveSucceeded,
}: TUseGameDetailsEditorOptions): TGameDetailsEditor => {
  const queryClient = useQueryClient();
  const [pendingIconUrl, setPendingIconUrl] = useState<string | undefined>();
  const [pendingThumbnailUrl, setPendingThumbnailUrl] = useState<string | undefined>();
  const [stagedIcon, setStagedIcon] = useState<TStagedMediaChange | undefined>();
  const [stagedThumbnail, setStagedThumbnail] = useState<TStagedMediaChange | undefined>();
  const [mediaError, setMediaError] = useState<TMediaError | undefined>();
  const [submissionErrorKey, setSubmissionErrorKey] = useState<string | undefined>();

  const invalidateMediaQueries = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: getGameIconQueryKey(universeId) });
    void queryClient.invalidateQueries({ queryKey: getGameThumbnailQueryKey(universeId) });
  }, [queryClient, universeId]);

  // Game details and genre live in different services, so `handleSave` owns the shared submission
  // error instead of each mutation racing to write it from its own `onError`.
  const { mutateAsync: updateGameDetails, isPending: isUpdateGameDetailsPending } = useMutation(
    getUpdateUniverseConfigurationMutationOptions(universeId, rootPlaceId),
  );

  const { mutateAsync: updateExperienceGenre, isPending: isUpdateExperienceGenrePending } =
    useMutation(getUpdateExperienceGenreMutationOptions(universeId));

  // A failed commit keeps its staged change and preview, so Save stays enabled and a retry is one
  // click rather than re-picking the same file. `handleSave` clears `mediaError` before committing
  // so a success here cannot wipe out the failure reported by the media commit running alongside it.
  const { mutateAsync: uploadIconAsync, isPending: isUploadIconPending } = useMutation({
    ...getUploadGameIconMutationOptions(universeId),
    onSuccess: () => {
      setStagedIcon(undefined);
      invalidateMediaQueries();
    },
    onError: () => {
      setMediaError('requestFailed');
    },
  });

  const { mutateAsync: uploadThumbnailAsync, isPending: isUploadThumbnailPending } = useMutation({
    ...getUploadGameThumbnailMutationOptions(universeId),
    onSuccess: () => {
      setStagedThumbnail(undefined);
      invalidateMediaQueries();
    },
    onError: () => {
      setMediaError('requestFailed');
      // The upload may have landed before removing the thumbnails it replaced failed.
      invalidateMediaQueries();
    },
  });

  const { mutateAsync: revertIconAsync, isPending: isRevertIconPending } = useMutation({
    ...getRevertGameIconMutationOptions(universeId),
    onSuccess: () => {
      setStagedIcon(undefined);
      setPendingIconUrl(undefined);
      invalidateMediaQueries();
    },
    onError: () => {
      setMediaError('requestFailed');
    },
  });

  const { mutateAsync: revertThumbnailsAsync, isPending: isRevertThumbnailsPending } = useMutation({
    ...getRevertGameThumbnailsMutationOptions(universeId),
    onSuccess: () => {
      setStagedThumbnail(undefined);
      setPendingThumbnailUrl(undefined);
      invalidateMediaQueries();
    },
    onError: () => {
      setMediaError('requestFailed');
      invalidateMediaQueries();
    },
  });

  const isIconQueryFetching = useIsFetching({ queryKey: getGameIconQueryKey(universeId) }) > 0;
  const isThumbnailQueryFetching =
    useIsFetching({ queryKey: getGameThumbnailQueryKey(universeId) }) > 0;
  // A save commits the media staged when it started, so staging is locked for its whole duration
  // rather than only while that media type has its own request in flight.
  const isSaving =
    isUpdateGameDetailsPending ||
    isUpdateExperienceGenrePending ||
    isUploadIconPending ||
    isUploadThumbnailPending ||
    isRevertIconPending ||
    isRevertThumbnailsPending;
  const isIconMediaPending = isSaving || isIconQueryFetching;
  const isThumbnailMediaPending = isSaving || isThumbnailQueryFetching;

  const handleUploadIcon = useCallback(
    (file: File) => {
      if (isIconMediaPending) {
        return;
      }
      const validationError = validateImageFile(file);
      if (validationError !== undefined) {
        setMediaError(validationError);
        return;
      }
      setMediaError(undefined);
      setPendingIconUrl(URL.createObjectURL(file));
      setStagedIcon({ type: 'upload', file });
    },
    [isIconMediaPending],
  );

  const handleUploadThumbnail = useCallback(
    (file: File) => {
      if (isThumbnailMediaPending) {
        return;
      }
      const validationError = validateImageFile(file);
      if (validationError !== undefined) {
        setMediaError(validationError);
        return;
      }
      setMediaError(undefined);
      setPendingThumbnailUrl(URL.createObjectURL(file));
      setStagedThumbnail({ type: 'upload', file });
    },
    [isThumbnailMediaPending],
  );

  const handleRevertIcon = useCallback(() => {
    if (isIconMediaPending) {
      return;
    }
    setMediaError(undefined);
    setPendingIconUrl(undefined);
    setStagedIcon({ type: 'revert' });
  }, [isIconMediaPending]);

  const handleRevertThumbnails = useCallback(() => {
    if (isThumbnailMediaPending) {
      return;
    }
    setMediaError(undefined);
    setPendingThumbnailUrl(undefined);
    setStagedThumbnail({ type: 'revert' });
  }, [isThumbnailMediaPending]);

  // Staged media is only ever committed by the save that was running when it was staged, so every
  // path that leaves the editor discards it along with its preview and the editor's errors.
  const reset = useCallback(() => {
    setMediaError(undefined);
    setSubmissionErrorKey(undefined);
    setStagedIcon(undefined);
    setStagedThumbnail(undefined);
    setPendingIconUrl(undefined);
    setPendingThumbnailUrl(undefined);
  }, []);

  const handleClose = useCallback(() => {
    reset();
    onClose();
  }, [onClose, reset]);

  // The icon and thumbnail are written independently, so neither one failing may cancel the other
  // or the game-details writes that follow. Each mutation reports its own failure through
  // `mediaError`; this only reports whether anything is left uncommitted.
  const commitStagedMedia = useCallback(async () => {
    const commitIcon = async () => {
      if (stagedIcon === undefined) {
        return;
      }
      await (stagedIcon.type === 'revert' ? revertIconAsync() : uploadIconAsync(stagedIcon.file));
    };
    const commitThumbnail = async () => {
      if (stagedThumbnail === undefined) {
        return;
      }
      await (stagedThumbnail.type === 'revert'
        ? revertThumbnailsAsync(thumbnailIds)
        : uploadThumbnailAsync({ file: stagedThumbnail.file, replacedThumbnailIds: thumbnailIds }));
    };

    const results = await Promise.allSettled([commitIcon(), commitThumbnail()]);
    return results.some((result) => result.status === 'rejected');
  }, [
    revertIconAsync,
    revertThumbnailsAsync,
    stagedIcon,
    stagedThumbnail,
    thumbnailIds,
    uploadIconAsync,
    uploadThumbnailAsync,
  ]);

  const handleSave = useCallback(
    async ({
      name: updatedName,
      description: updatedDescription,
      genre: updatedGenre,
      subgenre: updatedSubgenre,
    }: {
      name: string;
      description: string;
      genre?: TExperienceGenre;
      subgenre?: TExperienceSubgenre;
    }) => {
      onSaveStarted();
      setSubmissionErrorKey(undefined);
      setMediaError(undefined);

      const hasMediaFailure = await commitStagedMedia();

      const options = { name: updatedName, description: updatedDescription };
      const genreValue = getExperienceGenreValue(updatedGenre, updatedSubgenre);
      const hasDetailsChanged = updatedName !== name || updatedDescription !== description;
      const hasGenreChanged = updatedGenre !== genre || updatedSubgenre !== subgenre;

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
          { ...detailsResult.value, ...options },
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
      if (failure !== undefined) {
        setSubmissionErrorKey(getConfigureUniverseErrorTranslationKey(failure.reason));
      }

      // Whatever failed stays staged behind its own error, so the editor stays open and the next
      // Save retries only the part that did not land.
      if (failure !== undefined || hasMediaFailure) {
        onSaveCompleted(PublishingOperationStatus.Failure);
        return;
      }

      onSaveCompleted(PublishingOperationStatus.Success);
      // A success closes the editor without going through `handleClose`, so anything staged while
      // the save was in flight has to be dropped here or the next save would commit it unasked.
      reset();
      onSaveSucceeded();
    },
    [
      commitStagedMedia,
      description,
      genre,
      name,
      onSaveCompleted,
      onSaveStarted,
      onSaveSucceeded,
      queryClient,
      reset,
      rootPlaceId,
      subgenre,
      universeId,
      updateExperienceGenre,
      updateGameDetails,
    ],
  );

  useEffect(
    () => () => {
      if (pendingIconUrl !== undefined) {
        URL.revokeObjectURL(pendingIconUrl);
      }
    },
    [pendingIconUrl],
  );

  useEffect(
    () => () => {
      if (pendingThumbnailUrl !== undefined) {
        URL.revokeObjectURL(pendingThumbnailUrl);
      }
    },
    [pendingThumbnailUrl],
  );

  const formProps = useMemo<TGameDetailsFromProps>(
    () => ({
      name,
      description,
      genre,
      subgenre,
      isGenreLocked,
      onEditIcon: handleUploadIcon,
      onEditThumbnails: handleUploadThumbnail,
      onRevertIcon: handleRevertIcon,
      onRevertThumbnails: handleRevertThumbnails,
      iconUrl: stagedIcon?.type === 'revert' ? undefined : (pendingIconUrl ?? iconUrl),
      thumbnailUrl:
        stagedThumbnail?.type === 'revert' ? undefined : (pendingThumbnailUrl ?? thumbnailUrl),
      iconCreatorHubUrl,
      thumbnailCreatorHubUrl,
      mediaError,
      onSave: handleSave,
      onBack: handleClose,
      isSaving,
      isIconMediaPending,
      isThumbnailMediaPending,
      hasUnsavedMediaChanges: stagedIcon !== undefined || stagedThumbnail !== undefined,
      submissionErrorKey,
    }),
    [
      description,
      genre,
      isGenreLocked,
      subgenre,
      handleClose,
      handleRevertIcon,
      handleRevertThumbnails,
      handleSave,
      handleUploadIcon,
      handleUploadThumbnail,
      iconCreatorHubUrl,
      iconUrl,
      isIconMediaPending,
      isSaving,
      isThumbnailMediaPending,
      mediaError,
      name,
      pendingIconUrl,
      pendingThumbnailUrl,
      stagedIcon,
      stagedThumbnail,
      submissionErrorKey,
      thumbnailCreatorHubUrl,
      thumbnailUrl,
    ],
  );

  return useMemo(
    () => ({ formProps, actions: { close: handleClose, reset } }),
    [formProps, handleClose, reset],
  );
};

export default useGameDetailsEditor;
