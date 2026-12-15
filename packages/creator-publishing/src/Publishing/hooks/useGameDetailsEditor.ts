import { useCallback, useEffect, useMemo, useState } from 'react';
import { useIsFetching, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getPlaceImageMediaQueryKey,
  getUniverseIconQueryKey,
  getUniverseIconQueryOptions,
} from '../../queries/gameDetailsMediaQueries';
import {
  getUploadGameIconMutationOptions,
  getUploadGameThumbnailMutationOptions,
} from '../../queries/publishQueries';
import {
  MaxGameThumbnails,
  getGameIconQueryKey,
  getGameIconQueryOptions,
  getGameThumbnailQueryKey,
  getGameThumbnailQueryOptions,
} from '../../queries/thumbnailQueries';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
import { PublishingOperationStatus } from '../../telemetry/publishingEvents';
import defaultGameIcon from '../game-details/defaultGameIcon.jpg';
import defaultGameThumbnail from '../game-details/defaultGameThumbnail.jpg';
import type { TExperienceGenre, TExperienceSubgenre } from '../game-details/experienceGenres';
import type { TGameDetailsFromProps } from '../game-details/GameDetailsForm';
import { type TMediaError, validateImageFile } from '../game-details/mediaUpload';
import placeholderIcon from '../game-details/placeholderIcon.jpg';
import placeholderThumbnail from '../game-details/placeholderThumbnail.jpg';
import useSaveGameDetailsFields, { type TGameDetailsFields } from './useSaveGameDetailsFields';

type TStagedMediaChange = { type: 'upload'; file: File } | { type: 'default' };

const DefaultGameIconFilename = 'default-game-icon.jpg';
const DefaultGameThumbnailFilename = 'default-game-thumbnail.jpg';

const createDefaultMediaFile = async (imageUrl: string, filename: string) => {
  if (imageUrl.startsWith('data:')) {
    const [metadata, encodedImage] = imageUrl.split(',', 2);
    if (encodedImage === undefined || !metadata?.endsWith(';base64')) {
      throw new Error('Failed to decode default media.');
    }
    const decodedImage = atob(encodedImage);
    const bytes = Uint8Array.from(decodedImage, (character) => character.charCodeAt(0));
    return new File([bytes], filename, { type: 'image/jpeg' });
  }

  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error('Failed to load default media.');
  }
  return new File([await response.blob()], filename, { type: 'image/jpeg' });
};

type TUseGameDetailsEditorOptions = {
  universeId: number;
  rootPlaceId: number;
  name: string;
  description: string;
  genre: TExperienceGenre | undefined;
  subgenre: TExperienceSubgenre | undefined;
  isGenreLocked: boolean | undefined;
  genreLockExpirationTime: Date | undefined;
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
  genreLockExpirationTime,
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
  const iconImageQuery = useQuery(getUniverseIconQueryOptions(universeId));
  const [pendingIconUrl, setPendingIconUrl] = useState<string | undefined>();
  const [pendingThumbnailUrl, setPendingThumbnailUrl] = useState<string | undefined>();
  const [stagedIcon, setStagedIcon] = useState<TStagedMediaChange | undefined>();
  const [stagedThumbnail, setStagedThumbnail] = useState<TStagedMediaChange | undefined>();
  const [mediaError, setMediaError] = useState<TMediaError | undefined>();
  const [submissionErrorKey, setSubmissionErrorKey] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  // Invalidate only the medium that changed so a mixed save cannot refetch the other medium's pin.
  const invalidateIconQuery = useCallback(
    () => queryClient.invalidateQueries({ queryKey: getGameIconQueryKey(universeId) }),
    [queryClient, universeId],
  );

  const invalidateThumbnailQuery = useCallback(
    () => queryClient.invalidateQueries({ queryKey: getGameThumbnailQueryKey(universeId) }),
    [queryClient, universeId],
  );

  // Game details and genre live in different services, so `handleSave` owns the shared submission
  // error instead of each write racing to report its own.
  const { save: saveFields } = useSaveGameDetailsFields({
    universeId,
    rootPlaceId,
    name,
    description,
    genre,
    subgenre,
  });

  // Pin the uploaded defaults until the thumbnail service starts serving them.
  const showDefaultIcon = useCallback(() => {
    queryClient.setQueryData(getGameIconQueryOptions(universeId).queryKey, defaultGameIcon);
  }, [queryClient, universeId]);

  const showDefaultThumbnail = useCallback(() => {
    queryClient.setQueryData(getGameThumbnailQueryOptions(universeId).queryKey, (previous) =>
      previous === undefined ? previous : { ...previous, imageUrl: defaultGameThumbnail },
    );
  }, [queryClient, universeId]);

  // A failed commit keeps its staged change and preview, so Save stays enabled and a retry is one
  // click rather than re-picking the same file. `handleSave` clears `mediaError` before committing
  // so a success here cannot wipe out the failure reported by the media commit running alongside it.
  const { mutateAsync: uploadIconAsync } = useMutation({
    ...getUploadGameIconMutationOptions(universeId),
    onSuccess: () => {
      setStagedIcon(undefined);
      void invalidateIconQuery();
    },
    onError: () => {
      setMediaError('requestFailed');
    },
  });

  const { mutateAsync: uploadThumbnailAsync } = useMutation({
    ...getUploadGameThumbnailMutationOptions(universeId),
    onSuccess: () => {
      setStagedThumbnail(undefined);
      void invalidateThumbnailQuery();
    },
    onError: () => {
      setMediaError('requestFailed');
      // The upload may have landed before removing the thumbnails it replaced failed.
      void invalidateThumbnailQuery();
    },
  });

  const { mutateAsync: uploadDefaultIconAsync } = useMutation({
    ...getUploadGameIconMutationOptions(universeId),
    onSuccess: () => {
      setStagedIcon(undefined);
      showDefaultIcon();
    },
    onError: () => {
      setMediaError('requestFailed');
    },
  });

  const { mutateAsync: uploadDefaultThumbnailAsync } = useMutation({
    ...getUploadGameThumbnailMutationOptions(universeId),
    onSuccess: () => {
      setStagedThumbnail(undefined);
      showDefaultThumbnail();
      void invalidateThumbnailQuery().then(showDefaultThumbnail);
    },
    onError: () => {
      setMediaError('requestFailed');
      // The upload may have landed before removing the thumbnails it replaced failed.
      void invalidateThumbnailQuery();
    },
  });

  const isIconQueryFetching = useIsFetching({ queryKey: getGameIconQueryKey(universeId) }) > 0;
  const isThumbnailQueryFetching =
    useIsFetching({ queryKey: getGameThumbnailQueryKey(universeId) }) > 0;
  // A save commits the media staged when it started, so staging is locked for its whole duration
  // rather than only while that media type has its own request in flight.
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
      // The upload appends before the thumbnails it replaces are deleted, so a full list is
      // rejected by the service before that cleanup can make room.
      if (thumbnailIds.length >= MaxGameThumbnails) {
        setMediaError('tooManyThumbnails');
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
    [isThumbnailMediaPending, thumbnailIds.length],
  );

  const displayedIconUrl =
    stagedIcon?.type === 'default' ? defaultGameIcon : (pendingIconUrl ?? iconUrl);
  const displayedThumbnailUrl =
    stagedThumbnail?.type === 'default'
      ? defaultGameThumbnail
      : (pendingThumbnailUrl ?? thumbnailUrl);
  const isIconRevertDisabled = displayedIconUrl === defaultGameIcon;
  const isThumbnailRevertDisabled = displayedThumbnailUrl === defaultGameThumbnail;
  const previewIconUrl =
    stagedIcon === undefined &&
    pendingIconUrl === undefined &&
    iconImageQuery.data === null &&
    displayedIconUrl !== defaultGameIcon
      ? placeholderIcon
      : displayedIconUrl;
  const previewThumbnailUrl =
    stagedThumbnail === undefined && pendingThumbnailUrl === undefined && thumbnailUrl === undefined
      ? placeholderThumbnail
      : displayedThumbnailUrl;

  const handleRevertIcon = useCallback(() => {
    if (isIconMediaPending || isIconRevertDisabled) {
      return;
    }
    setMediaError(undefined);
    setPendingIconUrl(undefined);
    setStagedIcon({ type: 'default' });
  }, [isIconMediaPending, isIconRevertDisabled]);

  const handleRevertThumbnails = useCallback(() => {
    if (isThumbnailMediaPending || isThumbnailRevertDisabled) {
      return;
    }
    if (thumbnailIds.length >= MaxGameThumbnails) {
      setMediaError('tooManyThumbnails');
      return;
    }
    setMediaError(undefined);
    setPendingThumbnailUrl(undefined);
    setStagedThumbnail({ type: 'default' });
  }, [isThumbnailMediaPending, isThumbnailRevertDisabled, thumbnailIds.length]);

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
      try {
        if (stagedIcon.type === 'default') {
          const file = await createDefaultMediaFile(defaultGameIcon, DefaultGameIconFilename);
          await uploadDefaultIconAsync(file);
        } else {
          await uploadIconAsync(stagedIcon.file);
        }
      } catch (error) {
        setMediaError('requestFailed');
        throw error;
      }
    };
    const commitThumbnail = async () => {
      if (stagedThumbnail === undefined) {
        return;
      }
      if (thumbnailIds.length >= MaxGameThumbnails) {
        setMediaError('tooManyThumbnails');
        throw new Error('Thumbnail limit reached.');
      }
      try {
        if (stagedThumbnail.type === 'default') {
          const file = await createDefaultMediaFile(
            defaultGameThumbnail,
            DefaultGameThumbnailFilename,
          );
          await uploadDefaultThumbnailAsync({ file, replacedThumbnailIds: thumbnailIds });
        } else {
          await uploadThumbnailAsync({
            file: stagedThumbnail.file,
            replacedThumbnailIds: thumbnailIds,
          });
        }
      } catch (error) {
        setMediaError('requestFailed');
        throw error;
      }
    };

    const results = await Promise.allSettled([commitIcon(), commitThumbnail()]);
    if (stagedIcon !== undefined) {
      void queryClient.invalidateQueries({ queryKey: getUniverseIconQueryKey(universeId) });
    }
    if (stagedThumbnail !== undefined) {
      void queryClient.invalidateQueries({ queryKey: getPlaceImageMediaQueryKey(rootPlaceId) });
    }
    return results.some((result) => result.status === 'rejected');
  }, [
    queryClient,
    rootPlaceId,
    stagedIcon,
    stagedThumbnail,
    thumbnailIds,
    universeId,
    uploadDefaultIconAsync,
    uploadDefaultThumbnailAsync,
    uploadIconAsync,
    uploadThumbnailAsync,
  ]);

  const handleSave = useCallback(
    async (values: TGameDetailsFields) => {
      setIsSaving(true);
      try {
        onSaveStarted();
        setSubmissionErrorKey(undefined);
        setMediaError(undefined);

        const hasMediaFailure = await commitStagedMedia();
        const fieldsResult = await saveFields(values);
        if (fieldsResult.status === 'failure') {
          setSubmissionErrorKey(fieldsResult.submissionErrorKey);
        }

        // Whatever failed stays staged behind its own error, so the editor stays open and the next
        // Save retries only the part that did not land.
        if (fieldsResult.status === 'failure' || hasMediaFailure) {
          onSaveCompleted(PublishingOperationStatus.Failure);
          return;
        }

        onSaveCompleted(PublishingOperationStatus.Success);
        // A success closes the editor without going through `handleClose`, so anything staged while
        // the save was in flight has to be dropped here or the next save would commit it unasked.
        reset();
        onSaveSucceeded();
      } finally {
        setIsSaving(false);
      }
    },
    [commitStagedMedia, onSaveCompleted, onSaveStarted, onSaveSucceeded, reset, saveFields],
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
      genreLockExpirationTime,
      onEditIcon: handleUploadIcon,
      onEditThumbnails: handleUploadThumbnail,
      onRevertIcon: handleRevertIcon,
      onRevertThumbnails: handleRevertThumbnails,
      isIconRevertDisabled,
      isThumbnailRevertDisabled,
      iconUrl: previewIconUrl,
      thumbnailUrl: previewThumbnailUrl,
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
      genreLockExpirationTime,
      isGenreLocked,
      subgenre,
      handleClose,
      previewIconUrl,
      previewThumbnailUrl,
      handleRevertIcon,
      handleRevertThumbnails,
      isIconRevertDisabled,
      isThumbnailRevertDisabled,
      handleSave,
      handleUploadIcon,
      handleUploadThumbnail,
      iconCreatorHubUrl,
      isIconMediaPending,
      isSaving,
      isThumbnailMediaPending,
      mediaError,
      name,
      stagedIcon,
      stagedThumbnail,
      submissionErrorKey,
      thumbnailCreatorHubUrl,
    ],
  );

  return useMemo(
    () => ({ formProps, actions: { close: handleClose, reset } }),
    [formProps, handleClose, reset],
  );
};

export default useGameDetailsEditor;
