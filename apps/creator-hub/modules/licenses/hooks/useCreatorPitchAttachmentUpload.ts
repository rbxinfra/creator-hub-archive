import type { ChangeEvent } from 'react';
import { createElement, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { Alert } from '@rbx/ui';
import useIpSnackbar from '@modules/ip/hooks/useIpSnackbar';
import { CreatorType } from '@modules/miscellaneous/common';
import { AssetsUploadOperationStatus } from '@modules/react-query/assetsUpload/assetsUploadOperationStatusTypes';
import useAssetsUploadOperationStatusPolling from '@modules/react-query/assetsUpload/useAssetsUploadOperationStatusPolling';
import SelectedCreatorContext from '../context/SelectedCreatorContext';
import SelectedExperienceContext from '../context/SelectedExperienceContext';
import useCreatorPitchAttachmentLabels from '../hooks/useCreatorPitchAttachmentLabels';
import { useLogCreatorLicenseRequestFailure } from '../hooks/useLogCreatorLicenseRequestFailure';
import useUploadCreatorPitchImageMutation from '../hooks/useUploadCreatorPitchImageMutation';
import {
  CreatorPitchAttachmentErrorType,
  CreatorPitchAttachmentStatus,
  MAX_CREATOR_PITCH_ATTACHMENT_COUNT,
} from '../utils/constants';
import {
  CreatorLicenseRequestFailureOperation,
  CreatorLicenseRequestFailureStep,
} from '../utils/creatorLicenseRequestFailure';
import type {
  CreatorPitchAttachment,
  CreatorPitchAttachmentsOnChange,
} from '../utils/creatorPitchAttachmentTypes';
import { getAttachmentPatchFromUploadStatus } from '../utils/creatorPitchAttachmentUploadStatus';
import {
  getPitchAttachmentImageDimensions,
  isAcceptedPitchAttachment,
  isPitchAttachmentWithinResolutionLimit,
} from '../utils/creatorPitchAttachmentValidation';
import { createCreatorPitchAttachmentFromFile } from '../utils/prepareCreatorPitchAttachmentsFromFiles';

interface UseCreatorPitchAttachmentUploadParams {
  attachments: CreatorPitchAttachment[];
  onChange: CreatorPitchAttachmentsOnChange;
  userId: number | undefined;
  licenseId?: string;
}

const isResumablePitchAttachmentUpload = (
  attachment: CreatorPitchAttachment,
): attachment is CreatorPitchAttachment & { operationId: string } =>
  attachment.operationId != null && attachment.status === CreatorPitchAttachmentStatus.Uploading;

const useCreatorPitchAttachmentUpload = ({
  attachments,
  onChange,
  userId,
  licenseId,
}: UseCreatorPitchAttachmentUploadParams) => {
  const { mutateAsync: createUploadOperation } = useUploadCreatorPitchImageMutation();
  const { getAttachmentErrorTextForType } = useCreatorPitchAttachmentLabels();
  const { enqueueWithDefaults } = useIpSnackbar();
  const { selectedCreator } = useContext(SelectedCreatorContext);
  const { selectedExperienceId } = useContext(SelectedExperienceContext);
  const logFailure = useLogCreatorLicenseRequestFailure();
  const { addOperationId, getUploadStatus, uploadingOperationIds, moderatingOperationIds } =
    useAssetsUploadOperationStatusPolling();
  const pendingUploadAttachmentIds = useRef(new Set<string>());
  const reportedFailedAttachmentIds = useRef(new Set<string>());

  // Failed images are dropped from the list, so the error is only surfaced as a toast.
  const reportAttachmentError = useCallback(
    (attachmentId: string, errorType: CreatorPitchAttachmentErrorType, error?: unknown) => {
      if (reportedFailedAttachmentIds.current.has(attachmentId)) {
        return;
      }

      reportedFailedAttachmentIds.current.add(attachmentId);
      if (errorType === CreatorPitchAttachmentErrorType.UploadFailed) {
        logFailure(error ?? new Error('Pitch image upload failed'), {
          step: CreatorLicenseRequestFailureStep.SelectCreationReadiness,
          operation: CreatorLicenseRequestFailureOperation.UploadPitchImage,
          licenseId,
          creatorId: selectedCreator?.creatorId ?? userId,
          creatorType:
            selectedCreator?.creatorType ?? (userId != null ? CreatorType.User : undefined),
          experienceId: selectedExperienceId ?? undefined,
        });
      }
      enqueueWithDefaults({
        children: createElement(
          Alert,
          { severity: 'error' },
          getAttachmentErrorTextForType(errorType),
        ),
      });
    },
    [
      enqueueWithDefaults,
      getAttachmentErrorTextForType,
      licenseId,
      logFailure,
      selectedCreator?.creatorId,
      selectedCreator?.creatorType,
      selectedExperienceId,
      userId,
    ],
  );

  const operationIdsToResume = useMemo(
    () =>
      attachments.flatMap((attachment) =>
        isResumablePitchAttachmentUpload(attachment) ? [attachment.operationId] : [],
      ),
    [attachments],
  );

  // Re-register persisted operation IDs after remount (e.g. navigating Back then returning).
  // Polling state is local to this hook; attachment rows with operationId live in the container.
  useEffect(() => {
    operationIdsToResume.forEach((operationId) => {
      addOperationId(operationId);
    });
  }, [addOperationId, operationIdsToResume]);

  useEffect(() => {
    const failedAttachments = new Map<
      string,
      { errorType: CreatorPitchAttachmentErrorType; error?: unknown }
    >();

    attachments.forEach((attachment) => {
      if (attachment.operationId == null) {
        return;
      }

      const uploadStatus = getUploadStatus(attachment.operationId);
      if (
        uploadStatus.status === AssetsUploadOperationStatus.UploadFailed ||
        uploadStatus.status === AssetsUploadOperationStatus.UploadTimedOut
      ) {
        failedAttachments.set(attachment.id, {
          errorType: CreatorPitchAttachmentErrorType.UploadFailed,
          error: new Error(uploadStatus.errorMessage ?? 'Pitch image upload failed'),
        });
        return;
      }

      if (uploadStatus.status === AssetsUploadOperationStatus.Rejected) {
        failedAttachments.set(attachment.id, {
          errorType: CreatorPitchAttachmentErrorType.Moderated,
        });
      }
    });

    failedAttachments.forEach(({ errorType, error }, attachmentId) => {
      reportAttachmentError(attachmentId, errorType, error);
      pendingUploadAttachmentIds.current.delete(attachmentId);
    });

    onChange((previousAttachments) => {
      let hasChanges = false;
      const nextAttachments = previousAttachments.flatMap((attachment) => {
        if (failedAttachments.has(attachment.id)) {
          hasChanges = true;
          return [];
        }

        if (attachment.operationId == null) {
          return [attachment];
        }

        const patch = getAttachmentPatchFromUploadStatus(
          attachment,
          getUploadStatus(attachment.operationId),
        );

        if (patch == null) {
          return [attachment];
        }

        hasChanges = true;
        return [{ ...attachment, ...patch }];
      });

      return hasChanges ? nextAttachments : previousAttachments;
    });
  }, [
    attachments,
    getUploadStatus,
    moderatingOperationIds,
    onChange,
    reportAttachmentError,
    uploadingOperationIds,
  ]);

  const uploadAttachmentFile = useCallback(
    async (attachmentId: string, file: File, authenticatedUserId: number) => {
      try {
        const operationId = await createUploadOperation({
          file,
          userId: authenticatedUserId,
        });

        let attachmentStillExists = false;

        onChange((previousAttachments) => {
          attachmentStillExists = previousAttachments.some((item) => item.id === attachmentId);
          if (!attachmentStillExists) {
            return previousAttachments;
          }

          return previousAttachments.map((item) =>
            item.id === attachmentId ? { ...item, operationId } : item,
          );
        });

        if (attachmentStillExists) {
          addOperationId(operationId);
        }
      } catch (error) {
        if (pendingUploadAttachmentIds.current.has(attachmentId)) {
          pendingUploadAttachmentIds.current.delete(attachmentId);
          reportAttachmentError(attachmentId, CreatorPitchAttachmentErrorType.UploadFailed, error);
        }

        onChange((previousAttachments) => {
          if (!previousAttachments.some((item) => item.id === attachmentId)) {
            return previousAttachments;
          }

          return previousAttachments.filter((item) => item.id !== attachmentId);
        });
      }
    },
    [addOperationId, createUploadOperation, onChange, reportAttachmentError],
  );

  const addAndUploadAttachment = useCallback(
    async (file: File, authenticatedUserId: number) => {
      const attachment = createCreatorPitchAttachmentFromFile(file);

      if (attachment.status === CreatorPitchAttachmentStatus.Error) {
        reportAttachmentError(
          attachment.id,
          attachment.errorType ?? CreatorPitchAttachmentErrorType.UploadFailed,
        );
        return;
      }

      pendingUploadAttachmentIds.current.add(attachment.id);
      onChange((previousAttachments) => [...previousAttachments, attachment]);

      const dimensions = await getPitchAttachmentImageDimensions(file);

      // The creator can delete the row while the image is being decoded.
      if (!pendingUploadAttachmentIds.current.has(attachment.id)) {
        return;
      }

      if (
        dimensions != null &&
        !isPitchAttachmentWithinResolutionLimit(dimensions.width, dimensions.height)
      ) {
        pendingUploadAttachmentIds.current.delete(attachment.id);
        reportAttachmentError(attachment.id, CreatorPitchAttachmentErrorType.ResolutionTooLarge);
        onChange((previousAttachments) =>
          previousAttachments.filter((item) => item.id !== attachment.id),
        );
        return;
      }

      void uploadAttachmentFile(attachment.id, file, authenticatedUserId);
    },
    [onChange, reportAttachmentError, uploadAttachmentFile],
  );

  const handleFilesSelected = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = event.target.files;
      if (!selectedFiles || selectedFiles.length === 0 || userId == null) {
        event.target.value = '';
        return;
      }

      const acceptedFiles = Array.from(selectedFiles).filter((file) =>
        isAcceptedPitchAttachment(file),
      );

      if (acceptedFiles.length === 0) {
        event.target.value = '';
        return;
      }

      const remainingSlots = MAX_CREATOR_PITCH_ATTACHMENT_COUNT - attachments.length;
      const filesToAdd = acceptedFiles.slice(0, Math.max(0, remainingSlots));

      filesToAdd.forEach((file) => {
        void addAndUploadAttachment(file, userId);
      });

      event.target.value = '';
    },
    [addAndUploadAttachment, attachments.length, userId],
  );

  const handleRemove = useCallback(
    (attachmentId: string) => {
      pendingUploadAttachmentIds.current.delete(attachmentId);
      onChange((previousAttachments) =>
        previousAttachments.filter((item) => item.id !== attachmentId),
      );
    },
    [onChange],
  );

  const isAtMax = attachments.length >= MAX_CREATOR_PITCH_ATTACHMENT_COUNT;
  const canUpload = userId != null && !isAtMax;

  return {
    canUpload,
    handleFilesSelected,
    handleRemove,
  };
};

export default useCreatorPitchAttachmentUpload;
