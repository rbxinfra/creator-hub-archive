import type { FunctionComponent, ReactElement } from 'react';
import React, { useCallback, useState, useEffect, useContext, useRef } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import type { SubmitHandler } from 'react-hook-form';
import { useForm, Controller } from 'react-hook-form';
import { HubMeta, buildBreadcrumb, buildTitle } from '@rbx/creator-hub-history';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Icon,
  IconButton,
  Link,
  TextArea,
  TextInput,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import type { Creator, CreationContext } from '@modules/clients/assetsupload';
import assetsUploadApiClient from '@modules/clients/assetsupload';
import {
  CreatorInventoryAssetType,
  CreatorInventoryScopeType,
} from '@modules/clients/creatorInventory';
import itemConfigurationClient from '@modules/clients/itemconfiguration';
import { setAudioAttestation } from '@modules/clients/musicDiscovery';
import publishClient from '@modules/clients/publish';
import { getResponseFromError } from '@modules/clients/utils';
import AttestationSection from '@modules/creations/common/components/AttestationSection/AttestationSection';
import { buildCreationsUrl } from '@modules/creations/common/utils/creationsSectionRoutes';
import { cacheDevelopmentItemUpload } from '@modules/creations/common/utils/developmentItemsInventoryCache';
import { uploadAudioThumbnail } from '@modules/creations/developerItem/media/utils/audioThumbnailHelper';
import useTextDocumentGate from '@modules/creations/home/hooks/useTextDocumentGate';
import { translateAssetType } from '@modules/creations/unifiedFeeSystem/helper/UnifiedFeeSystemHelper';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import GroupFeaturesStatus from '@modules/group/components/moderation/GroupFeaturesStatus';
import { Asset, HttpStatusCodes } from '@modules/miscellaneous/common';
import FormMode from '@modules/miscellaneous/common/enums/FormMode';
import ThumbnailImageUploader from '@modules/miscellaneous/components/uploaders/components/ThumbnailImageUploader';
import { thumbnailImageTypes } from '@modules/miscellaneous/components/uploaders/constants/size';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import type { CreateAssetFormProps } from '../constants/AssetTypeConstants';
import {
  isCreateAssetAvailable,
  dashboardAssetTypeToOpenCloudAssetType,
  maxFileSizeMB,
  allowedAssetTypeFormats,
  purchasableAssetTypes,
  quotaEnabledAssetTypes,
  getInfoUrl,
  maxDurationInSeconds,
  maxResolution,
} from '../constants/AssetTypeConstants';
import {
  assetUploadOperationStatusPollingIntervalMs,
  assetUploadOperationStatusPollingMaxRetries,
  assetUploadOperationStatusMaxConsecutivePollErrors,
  assetUploadOperationStatusBackoffBase,
} from '../constants/commonConstants';
import {
  assetCreationAttemptEventModel,
  assetCreationFailureEventModel,
} from '../constants/eventConstants';
import useAvatarBackgroundAccess from '../hooks/useAvatarBackgroundAccess';
import useAvatarBackgroundPreviewGate from '../hooks/useAvatarBackgroundPreviewGate';
import useDisplayImageUrl from '../hooks/useDisplayImageUrl';
import AssetSelection from './AssetSelection';
import type { FileRejections } from './AssetUploader';
import AssetUploader, { getFileRejectMessage } from './AssetUploader';
import AvatarBackgroundPreviewPanel from './avatarBackgroundPreview/AvatarBackgroundPreviewPanel';
import createAssetFormContext from './providers/CreateAssetFormContext';
import type { AssetUploadFormType, AssetUploadPollResult } from './type';
import { AssetUploadPollStatus, CreateAssetRegisterOptions } from './type';

export type configureAssetUpload = {
  targetType: string;
  file: File;
  name: string;
  description: string;
  creatorId: number;
  creatorType: string;
};

const forbiddenStatusCode: number = HttpStatusCodes.FORBIDDEN;

const pageHeadingByAsset: Partial<Record<Asset, string>> = {
  [Asset.AvatarBackground]: 'Heading.CreateBackgrounds',
};

const creatorInventoryAssetTypeByAsset: Partial<Record<Asset, CreatorInventoryAssetType>> = {
  [Asset.Animation]: CreatorInventoryAssetType.Animation,
  [Asset.Audio]: CreatorInventoryAssetType.Audio,
  [Asset.Decal]: CreatorInventoryAssetType.Decal,
  [Asset.Image]: CreatorInventoryAssetType.Image,
  [Asset.Mesh]: CreatorInventoryAssetType.Mesh,
  [Asset.MeshPart]: CreatorInventoryAssetType.MeshPart,
  [Asset.Model]: CreatorInventoryAssetType.Model,
  [Asset.Plugin]: CreatorInventoryAssetType.Plugin,
  [Asset.TextDocument]: CreatorInventoryAssetType.TextDocument,
  [Asset.Video]: CreatorInventoryAssetType.Video,
};

// Asset types whose upload page is locked to a single type (no Asset Type picker shown).
const singleAssetTypeUploads: Asset[] = [Asset.AvatarBackground];

const assetByValue = new Map<string, Asset>(Object.values(Asset).map((asset) => [asset, asset]));

const isGroupAssetCreationAuthorizationError = (msg: string, errorCode: number | string) =>
  Number(errorCode) === forbiddenStatusCode &&
  /unauthorized to create an? .+ asset as Group/i.test(msg);

const parseUploadedAssetId = (assetId: unknown): number | null => {
  const parsedAssetId =
    typeof assetId === 'number'
      ? assetId
      : typeof assetId === 'string'
        ? Number.parseInt(assetId, 10)
        : Number.NaN;
  return Number.isSafeInteger(parsedAssetId) && parsedAssetId > 0 ? parsedAssetId : null;
};

/** How long a dropped background waits for the preview flag before it's handled as flag off. */
const PREVIEW_GATE_TIMEOUT_MS = 3000;

/**
 * Puts the preview beside the form; without one, the wrapper doesn't affect layout. The wrapper is
 * always rendered so the form isn't remounted (losing the selected file) when the flag loads.
 */
const FormLayout = ({
  preview,
  children,
}: {
  preview: ReactElement | null;
  children: ReactElement;
}) => (
  <div
    className={
      preview
        ? 'flex flex-col large:flex-row items-start gap-xlarge width-full'
        : '[display:contents]'
    }>
    {children}
    {preview}
  </div>
);

const CreateAssetForm: FunctionComponent<React.PropsWithChildren<CreateAssetFormProps>> = ({
  assetType,
}) => {
  const { trackerClient } = useEventTrackerProvider();
  const { user } = useAuthentication();
  const isTextDocumentEnabled = useTextDocumentGate();
  const intl = useTranslation();
  const { translate, translateHTML, translateWithNamespace } = intl;
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const locale = useLocalization().locale ?? Locale.English;

  const { droppedFile, updateDroppedFile } = useContext(createAssetFormContext);
  const [selectAssetType, setAssetType] = useState<Asset>(assetType);
  const [uploadFee, setUploadFee] = useState<number>(0);
  const [disableUpload, setDisableUpload] = useState<boolean>(false);
  const [isAssetUploading, setIsAssetUploading] = useState<boolean>(false);
  const [assetCreationErrorMsg, setAssetCreationErrorMsg] = useState<string>('');
  // Kept apart from assetCreationErrorMsg, which the fee effect resets whenever it re-runs.
  const [fileRejectionErrorMsg, setFileRejectionErrorMsg] = useState<string>('');
  const [isConfirmDialogShown, setIsConfirmDialogShown] = useState<boolean>(false);
  const [quotaMessage, setQuotaMessage] = useState<string>(
    translate('Message.AssetLimitInfo', {
      assetType: selectAssetType,
    }),
  );
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [isAttestationComplete, setIsAttestationComplete] = useState<boolean>(false);
  const hasBackgroundAccess = useAvatarBackgroundAccess();
  const { ready: isGateReady, isEnabled: isBackgroundPreviewEnabled } =
    useAvatarBackgroundPreviewGate();
  const [hasGateTimedOut, setHasGateTimedOut] = useState<boolean>(false);
  const skipUploaderMountResetRef = useRef<boolean>(false);
  const isAvatarBackground = selectAssetType === Asset.AvatarBackground;
  // Until the flag loads, a background can't be submitted and a dropped one is held, so both get
  // the checks the flag turns on.
  const isGatePending = isAvatarBackground && !isGateReady && !hasGateTimedOut;
  const isWaitingForGate = isGatePending && droppedFile != null;

  useEffect(() => {
    if (!isGatePending) {
      return undefined;
    }
    const timer = setTimeout(() => setHasGateTimedOut(true), PREVIEW_GATE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isGatePending]);

  useEffect(() => {
    if (isWaitingForGate) {
      skipUploaderMountResetRef.current = true;
    }
  }, [isWaitingForGate]);

  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState,
    getFieldState,
    resetField,
  } = useForm<AssetUploadFormType>({
    mode: FormMode.OnTouched,
    reValidateMode: FormMode.OnChange,
    defaultValues: {
      name: '',
      description: translate(`Label.${assetType}`),
      file: null,
      assetType,
    },
    shouldUnregister: true,
  });
  const { errors, isValid, isValidating } = formState;
  const currentGroup = useCurrentGroup();

  const getGroupId = useCallback(() => {
    return currentGroup?.id ?? null;
  }, [currentGroup?.id]);

  const handleAssetTypeChange = (value: string) => {
    setAssetCreationErrorMsg('');
    setFileRejectionErrorMsg('');
    setDisableUpload(false);
    setIsAttestationComplete(false);
    const selected = assetByValue.get(value) ?? assetType;
    setAssetType(selected);
    if (!getFieldState('description').isDirty) {
      setValue('description', translate(`Label.${selected}`));
    }
    let queryParams = `assetType=${selected}`;
    const groupId = getGroupId();
    if (groupId) {
      queryParams += `&groupId=${groupId}`;
    }
    void router.push(`/dashboard/creations/upload?${queryParams}`, undefined, { shallow: true });
  };

  const assetTypeTranslateFunction = useCallback(
    (assetTypeToTranslate: string) => {
      return translate(`Label.${assetTypeToTranslate}`);
    },
    [translate],
  );

  const handleReset = useCallback(() => {
    resetField('file');
    resetField('name', { keepDirty: false });
    resetField('description', {
      keepDirty: false,
      defaultValue: assetTypeTranslateFunction(selectAssetType),
    });
    setThumbnailFile(null);
    setPreviewFile(null);
    setFileRejectionErrorMsg('');
  }, [resetField, selectAssetType, assetTypeTranslateFunction]);

  const handleUploaderReset = useCallback(() => {
    // The uploader's mount reset after the wait would discard edits made while waiting.
    if (skipUploaderMountResetRef.current) {
      skipUploaderMountResetRef.current = false;
      return;
    }
    handleReset();
  }, [handleReset]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await publishClient.getAssetQuotas('RateLimitUpload', selectAssetType);
        const quota = response.quotas?.[0];
        let quotaInfo = '';
        if (
          quota &&
          typeof quota.usage !== 'undefined' &&
          typeof quota.capacity !== 'undefined' &&
          typeof quota.duration !== 'undefined'
        ) {
          if (quota.capacity === 0) {
            quotaInfo = translate('Message.AssetUploadNoCapacity', {
              assetType: selectAssetType,
            });
            setDisableUpload(true);
          } else if (quota.usage === 0) {
            quotaInfo =
              quota.duration === 'Month'
                ? translate('Message.UploadQuotaCapacityMonth', {
                    assetType: selectAssetType,
                    capacity: String(quota.capacity),
                    duration: translate('Label.Month'),
                  })
                : translate('Message.AssetLimitInfo', {
                    assetType: selectAssetType,
                  });
          } else if (quota.expirationTime !== undefined) {
            const expiry = new Date(quota.expirationTime).toLocaleString();
            const remainingQuota = quota.capacity - quota.usage;
            quotaInfo =
              remainingQuota > 0
                ? translate('Message.UploadQuotaInfo', {
                    assetType: selectAssetType,
                    usage: String(remainingQuota),
                    capacity: String(quota.capacity),
                    expiry,
                  })
                : translate('Message.UploadQuotaReachedInfo', {
                    assetType: selectAssetType,
                    quota: String(remainingQuota),
                    capacity: String(quota.capacity),
                    expiry,
                  });
            if (remainingQuota <= 0) {
              setDisableUpload(true);
            }
          }
        } else {
          quotaInfo = translate('Message.AssetLimitInfo', {
            assetType: selectAssetType,
          });
        }
        setQuotaMessage(quotaInfo);
      } catch {
        setQuotaMessage(
          translate('Message.AssetLimitInfo', {
            assetType: selectAssetType,
          }),
        );
      }
    };
    if (quotaEnabledAssetTypes.includes(selectAssetType)) {
      void fetchData();
    }
    return () => {
      setQuotaMessage('');
    };
    // `translate` is memoized on the localization context, so this refetches on asset-type change
    // and once more when translations finish loading -- not on every render.
  }, [selectAssetType, translate]);

  useEffect(() => {
    setAssetCreationErrorMsg('');
    setDisableUpload(false);
    const fetchData = async (creatorId: number | undefined) => {
      try {
        // NOTE(nkachkovsky 07/25/2023): Manually set Video upload fee to 2000 robux until itemConfigurationClient updated to support video
        if (selectAssetType === Asset.Video) {
          setUploadFee(2000);
        } else {
          const translatedAssetType = translateAssetType(selectAssetType);
          const response = await itemConfigurationClient.getItemUploadFee(
            translatedAssetType,
            undefined,
          );

          if (response.price !== undefined && response.price > 0) {
            setUploadFee(response.price);
          }
          if (response.canAfford === false) {
            trackerClient.sendEvent(
              assetCreationFailureEventModel(assetType, creatorId, 'InsufficientFunds'),
            );
            setIsConfirmDialogShown(false);
            setDisableUpload(true);
            setAssetCreationErrorMsg(translate('Message.InsufficientFunds'));
          }
        }
      } catch {
        setIsConfirmDialogShown(false);
        setDisableUpload(true);
        setAssetCreationErrorMsg(translate('Message.AssetCreationFailed'));
      }
    };

    if (purchasableAssetTypes.includes(selectAssetType)) {
      const groupId = getGroupId();
      const isGroup = groupId !== null;
      const creatorId = isGroup ? parseInt(groupId.toString(), 10) : user?.id;
      void fetchData(creatorId);
    }
    // The fee and affordability are per-creator, so this intentionally re-runs when the acting
    // user or group changes; every dependency here is stable or a primitive.
  }, [selectAssetType, trackerClient, translate, assetType, getGroupId, user?.id]);

  const handleFileChange = useCallback(
    (file: File | null) => {
      setAssetCreationErrorMsg('');
      setFileRejectionErrorMsg('');
      setPreviewFile(file);
      // A cleared (rejected) file resets fields like Remove does, so no "required" errors appear.
      if (file === null) {
        resetField('file');
        if (!getFieldState('name').isDirty) {
          resetField('name', { keepDirty: false });
        }
        return;
      }
      setValue('file', file, { shouldValidate: true });
      if (!getFieldState('name').isDirty) {
        setValue('name', file.name.slice(0, file.name.lastIndexOf('.')), { shouldValidate: true });
      }
    },
    [setValue, getFieldState, resetField],
  );

  const handleFileReject = useCallback(
    (rejection: FileRejections) => {
      setFileRejectionErrorMsg(
        rejection.errors
          .map((status) => getFileRejectMessage(status, translate, maxFileSizeMB(selectAssetType)))
          .filter((message) => message !== null)
          .join(' '),
      );
    },
    [selectAssetType, translate],
  );

  const redirectBack = useCallback(() => {
    void router.push(
      buildCreationsUrl({ activeTab: selectAssetType, groupId: getGroupId() ?? undefined }),
    );
  }, [router, selectAssetType, getGroupId]);

  const getTranslatedVideoErrorMessages = (msg: string, defaultMessage: string) => {
    if (/No Video stream is found in the file/i.test(msg)) {
      return translate('Message.NoVideoStream');
    }
    if (/Too many video streams are found in the file/i.test(msg)) {
      return translate('Message.TooManyVideoStreams');
    }
    if (/Too many audio streams are found in the file/i.test(msg)) {
      return translate('Message.TooManyAudioStreams');
    }
    if (/The duration of the file is too long/i.test(msg)) {
      return translate('Message.DurationTooLong');
    }
    if (/The bitrate of the file is too high/i.test(msg)) {
      return translate('Message.BitrateTooHigh');
    }
    if (/Unsupported video codec/i.test(msg)) {
      return translate('Message.UnsupportedVideoCodec');
    }
    if (/Unsupported audio codec/i.test(msg)) {
      return translate('Message.UnsupportedAudioCodec');
    }
    if (/Unsupported video resolution/i.test(msg)) {
      return translate('Message.UnsupportedVideoResolution');
    }
    if (/Unsupported video frame rate/i.test(msg)) {
      return translate('Message.UnsupportedVideoFrameRate');
    }
    if (/Unsupported video pixel format/i.test(msg)) {
      return translate('Message.UnsupportedVideoPixelFormat');
    }
    if (/Unsupported video color space/i.test(msg)) {
      return translate('Message.UnsupportedVideoColorSpace');
    }
    if (/Unsupported audio sample rate/i.test(msg)) {
      return translate('Message.UnsupportedAudioSampleRate');
    }
    if (/Unsupported audio channel count/i.test(msg)) {
      return translate('Message.UnsupportedAudioChannelCount');
    }
    if (/Unsupported audio sample format/i.test(msg)) {
      return translate('Message.UnsupportedAudioSampleFormat');
    }
    if (/File corrupted/i.test(msg)) {
      return translate('Message.FileCorrupted');
    }
    return defaultMessage;
  };

  const getTranslatedImageErrorMessages = (msg: string, defaultMessage: string) => {
    if (/Invalid image dimensions/i.test(msg)) {
      return translate('Message.ItemConfigurationBadRequestError');
    }
    if (/Invalid image format/i.test(msg)) {
      return translate('Message.InvalidImageFormat');
    }
    if (/Image resolution/i.test(msg)) {
      return translate('Message.DecalResolutionLimits');
    }
    return defaultMessage;
  };

  const getTranslatedAvatarBackgroundErrorMessages = (msg: string, defaultMessage: string) => {
    if (/Invalid image format/i.test(msg)) {
      return translate('Message.InvalidImageFormat');
    }
    if (/Invalid image dimensions/i.test(msg)) {
      return translate('Message.AvatarBackgroundInvalidDimensions');
    }
    if (/alpha channel/i.test(msg)) {
      return translate('Message.AvatarBackgroundAlphaChannelNotAllowed');
    }
    return defaultMessage;
  };

  const getTranslatedGenericErrorMessages = (msg: string, errorCode: number | string) => {
    if (isGroupAssetCreationAuthorizationError(msg, errorCode)) {
      return translate('Error.ItemConfiguration.InvalidGroupPermission');
    }
    if (/moderated/i.test(msg)) {
      return translate('Message.NameOrDescriptionModeratedError');
    }
    if (/InsufficientFunds/i.test(msg)) {
      return translate('Message.InsufficientFunds');
    }
    if (/Id( )?Verification/i.test(msg)) {
      return translate('Message.IdVerification');
    }
    // The upload pipeline reports a missing subscription as "Roblox Plus is required ...".
    if (/Premium|Roblox Plus/i.test(msg)) {
      // The shared message is a lowercase fragment written to follow a publish/save prefix.
      const missingSubscription = translateWithNamespace(
        TranslationNamespace.ConfigureItem,
        'Message.MissingPremiumSubscription',
      );
      return missingSubscription.charAt(0).toUpperCase() + missingSubscription.slice(1);
    }
    if (/rate limit/i.test(msg)) {
      return translate('Message.UploadRateLimited');
    }
    if (/upload attempt/i.test(msg)) {
      setDisableUpload(true);
      return translate('Message.UploadAttemptLimitReached');
    }
    // The upload pipeline reports an exhausted marketplace action quota as
    // "You can only upload {quota} ... items ...".
    if (/available quota|You can only upload \d+ .*items/i.test(msg)) {
      setDisableUpload(true);
      return translate('Message.UploadQuotaExhausted');
    }
    return translate('Message.AssetCreationFailed');
  };

  const processErrorMessage = (
    msg: string,
    errorCode: number | string,
    creatorId: number | undefined,
  ) => {
    let message = getTranslatedGenericErrorMessages(msg, errorCode);
    // Get asset specific error messages
    if (
      assetType === Asset.Decal ||
      assetType === Asset.TShirt ||
      assetType === Asset.Shirt ||
      assetType === Asset.Pants
    ) {
      message = getTranslatedImageErrorMessages(msg, message);
    } else if (assetType === Asset.Video) {
      message = getTranslatedVideoErrorMessages(msg, message);
    } else if (assetType === Asset.AvatarBackground) {
      message = getTranslatedAvatarBackgroundErrorMessages(msg, message);
    }
    trackerClient.sendEvent(
      assetCreationFailureEventModel(
        selectAssetType,
        creatorId,
        `code:${errorCode},message:${msg}`,
      ),
    );
    setAssetCreationErrorMsg(message);
    setIsConfirmDialogShown(false);
  };

  const getErrorMessageFromAssetUploadAPI = async (e: unknown, creatorId: number | undefined) => {
    const r = getResponseFromError(e);
    const errorCode = r?.status ?? HttpStatusCodes.INTERNAL_SERVER_ERROR;
    try {
      const body: unknown = await r?.json();
      const messageValue =
        body !== null && typeof body === 'object' && 'message' in body
          ? (body as Record<string, unknown>).message
          : undefined;
      const message = typeof messageValue === 'string' ? messageValue : undefined;
      processErrorMessage(message ?? 'AssetCreationFailed', errorCode, creatorId);
    } catch {
      processErrorMessage('AssetCreationFailed', errorCode, creatorId);
    }
  };

  const pollForCompletedOperation = async (
    operationId: string,
    creatorId: number | undefined,
    currentAttempt: number,
    consecutivePollErrors = 0,
  ): Promise<AssetUploadPollResult> => {
    let operation: Awaited<ReturnType<typeof assetsUploadApiClient.getOperationStatus>>;
    try {
      operation = await assetsUploadApiClient.getOperationStatus(operationId);
    } catch (e) {
      // A single transient getOperationStatus failure must not abort an upload that is
      // still succeeding server-side. Retry with backoff up to a bounded number of
      // consecutive failures before surfacing the error.
      // Exhausted transient-failure tolerance: re-throw so the single error handler in
      // uploadAsset's catch reports it (consistent with createAssetAndGetOperationId failures).
      if (consecutivePollErrors >= assetUploadOperationStatusMaxConsecutivePollErrors) {
        throw e;
      }
      await new Promise((r) => {
        setTimeout(
          r,
          assetUploadOperationStatusPollingIntervalMs *
            assetUploadOperationStatusBackoffBase ** consecutivePollErrors,
        );
      });
      return pollForCompletedOperation(
        operationId,
        creatorId,
        currentAttempt + 1,
        consecutivePollErrors + 1,
      );
    }

    const isOperationDone = operation?.done ?? false;

    if (isOperationDone) {
      if (operation?.error != null) {
        const errorCode = operation?.error?.code ?? HttpStatusCodes.INTERNAL_SERVER_ERROR;
        const message = operation?.error?.message ?? 'AssetCreationFailed';
        processErrorMessage(message, errorCode, creatorId);
        return { status: AssetUploadPollStatus.Failed };
      }
      const assetId = parseUploadedAssetId(operation?.response?.assetId);
      // A done-without-error operation that carries no asset id still succeeded server-side, so
      // report it as pending rather than as a failure the creator should pay to retry.
      return assetId == null
        ? { status: AssetUploadPollStatus.Pending }
        : { status: AssetUploadPollStatus.Succeeded, assetId };
    }

    if (currentAttempt > assetUploadOperationStatusPollingMaxRetries) {
      // Out of polling budget while the operation is still running. The upload was accepted (and
      // any fee already charged) and keeps processing server-side, so this is not a failure.
      return { status: AssetUploadPollStatus.Pending };
    }

    await new Promise((r) => {
      setTimeout(r, assetUploadOperationStatusPollingIntervalMs);
    });
    return pollForCompletedOperation(operationId, creatorId, currentAttempt + 1, 0);
  };

  // Declared above uploadAsset because the upload flow closes over it, and listed in that
  // callback's dependency array: translation resources arrive after the first render, so a
  // callback holding the pre-load lookup would show an empty snackbar. This key lives in the
  // AssetUpload namespace rather than this component's default one, so it is read explicitly.
  const uploadStillProcessingMessage = translateWithNamespace(
    TranslationNamespace.AssetUpload,
    'Message.AssetUploadStillProcessing',
  );

  const uploadAsset = useCallback(
    async (file: File, name: string, description: string) => {
      setAssetCreationErrorMsg('');
      setDisableUpload(false);
      const uploadGroupId = getGroupId();
      const isGroupUpload = uploadGroupId !== null;
      const parsedGroupId = isGroupUpload ? parseInt(uploadGroupId.toString(), 10) : undefined;
      const creator: Creator = isGroupUpload ? { groupId: parsedGroupId } : { userId: user?.id };
      const creatorId = isGroupUpload ? parsedGroupId : creator.userId;
      trackerClient.sendEvent(
        assetCreationAttemptEventModel(selectAssetType, file.size, creatorId ?? undefined),
      );
      const creationContext: CreationContext = {
        creator,
        expectedPrice: purchasableAssetTypes.includes(selectAssetType) ? uploadFee : 0,
      };
      const req = {
        displayName: name,
        description,
        assetType: dashboardAssetTypeToOpenCloudAssetType[selectAssetType],
        creationContext,
      };
      try {
        const assetUploadOperationId = await assetsUploadApiClient.createAssetAndGetOperationId(
          req,
          file,
        );
        const pollResult = await pollForCompletedOperation(
          assetUploadOperationId,
          creatorId ?? undefined,
          0,
        );

        if (pollResult.status === AssetUploadPollStatus.Failed) {
          // processErrorMessage already surfaced the reason and closed the confirmation dialog.
          return;
        }

        if (pollResult.status === AssetUploadPollStatus.Pending) {
          // The upload was accepted and any fee already charged, so leaving the confirmation
          // dialog open would invite a retry that charges the creator a second time and creates a
          // duplicate asset. Close it, explain that the asset is still processing, and navigate
          // away from the form.
          setIsConfirmDialogShown(false);
          toast({ title: uploadStillProcessingMessage, shouldAutoDismiss: false });
          redirectBack();
          return;
        }

        const createdAssetId = pollResult.assetId;

        if (thumbnailFile) {
          try {
            await uploadAudioThumbnail(
              createdAssetId,
              thumbnailFile,
              isGroupUpload,
              user?.id,
              parsedGroupId,
            );
          } catch {
            toast({ title: translate('Message.AudioThumbnailUploadFailed') });
          }
        }

        if (selectAssetType === Asset.Audio) {
          try {
            await setAudioAttestation(createdAssetId, true);
          } catch {
            toast({ title: translate('Message.AttestationSaveFailed') });
          }
        }

        const creatorInventoryAssetType = creatorInventoryAssetTypeByAsset[selectAssetType];
        if (creatorId != null && creatorInventoryAssetType != null) {
          cacheDevelopmentItemUpload(queryClient, {
            assetId: createdAssetId,
            assetType: creatorInventoryAssetType,
            name,
            scope: {
              id: creatorId,
              type: isGroupUpload
                ? CreatorInventoryScopeType.Group
                : CreatorInventoryScopeType.User,
            },
          });
        }
        redirectBack();
      } catch (e) {
        await getErrorMessageFromAssetUploadAPI(e, creatorId ?? undefined);
      }
    },
    // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
    // responsible for triaging issue.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- TODO: Codeowners should check this
    [
      selectAssetType,
      user,
      uploadFee,
      trackerClient,
      thumbnailFile,
      queryClient,
      uploadStillProcessingMessage,
      getGroupId,
      redirectBack,
    ],
  );
  const onButtonSubmit: SubmitHandler<AssetUploadFormType> = useCallback(
    async (data) => {
      setIsAssetUploading(true);
      if (data.file) {
        await uploadAsset(data.file, data.name, data.description);
      }
      setIsAssetUploading(false);
    },
    [uploadAsset],
  );
  useEffect(() => {
    register('file', CreateAssetRegisterOptions.file);

    if (droppedFile != null && !isWaitingForGate) {
      // Enabled avatar background drops are reported by AssetUploader after validation.
      if (!isAvatarBackground || !isBackgroundPreviewEnabled) {
        handleFileChange(droppedFile);
      }
      updateDroppedFile();
    }
  }, [
    register,
    selectAssetType,
    droppedFile,
    handleFileChange,
    isAvatarBackground,
    isBackgroundPreviewEnabled,
    isWaitingForGate,
    updateDroppedFile,
  ]);

  const handlePrimaryClick = useCallback(() => {
    if (purchasableAssetTypes.includes(selectAssetType) && uploadFee > 0) {
      setIsConfirmDialogShown(true);
    } else {
      void handleSubmit(onButtonSubmit)();
    }
  }, [selectAssetType, onButtonSubmit, handleSubmit, uploadFee]);

  const getTextFieldMessage = (maxTextLength: number, currentTextLength: number) => {
    if (currentTextLength === 0) {
      return translate('Message.CharacterLimit', {
        limit: `${maxTextLength}`,
      });
    }
    return translate('Message.TextFieldCharacterCount', {
      currentTextLength: `${currentTextLength}`,
      maxTextLength: `${maxTextLength}`,
    });
  };

  // Avatar Background is created via its dedicated Create Backgrounds entry point, not the
  // generic Asset Type picker, so it is always excluded from the dropdown options.
  const creatableAssetTypes = Object.values(Asset).filter(
    (type) =>
      isCreateAssetAvailable(type, isTextDocumentEnabled === true) &&
      type !== Asset.AvatarBackground,
  );

  const showAssetTypePicker = !singleAssetTypeUploads.includes(assetType);

  const isAudioRevampEnabled = selectAssetType === Asset.Audio;

  const uploadButtonWithRobux = (fee: number) => {
    if (fee > 0) {
      return translate('UploadWithRobux', {
        price: `${fee}`,
      });
    }
    return translate('Action.UploadSimple');
  };

  const showBackgroundPreview = isAvatarBackground && isBackgroundPreviewEnabled;
  // Only set for a file that passed the uploader's checks, so the preview stays hidden otherwise.
  const previewImageUrl = useDisplayImageUrl(showBackgroundPreview ? previewFile : null);
  // Avatar background changes ship ungated; all other asset types are gated on Backgrounds access.
  const showCtaEnhancements = isAvatarBackground || hasBackgroundAccess;
  const isPurchasable = purchasableAssetTypes.includes(selectAssetType);
  const showUploadFeeRow = showCtaEnhancements && isPurchasable && uploadFee > 0;
  // Lowercased asset type name (e.g. "shirt", "avatar background") interpolated into the dialog copy.
  const assetTypeName = translate(`Label.${selectAssetType}`).toLowerCase();

  const createAssetTitle = tPendingTranslation(
    'Create asset',
    'Asset upload page title and entry CTA shown to creators with Backgrounds access (replaces "Upload Asset").',
    translationKey('Label.CreateAssetSimple', TranslationNamespace.AssetUpload),
  );
  const uploadFeeLabel = tPendingTranslation(
    'Upload fee',
    'Label preceding the Robux upload fee amount shown above the upload/cancel buttons on the asset upload page.',
    translationKey('Label.UploadFee', TranslationNamespace.AssetUpload),
  );
  const uploadFeeTooltip = tPendingTranslation(
    'Fees are not refunded if an item is rejected through moderation.',
    'Tooltip explaining that the upload fee is non-refundable when an item is rejected through moderation.',
    translationKey('Message.UploadFeeNonRefundable', TranslationNamespace.AssetUpload),
  );
  const createConfirmTitle = tPendingTranslation(
    'Create {assetType}',
    'Title of the upload confirmation dialog; {assetType} is the lowercased asset type name, e.g. "shirt".',
    translationKey('Heading.CreateAssetConfirm', TranslationNamespace.AssetUpload),
    { assetType: assetTypeName },
  );
  const createConfirmContent = tPendingTranslation(
    "You'll be charged a {price} Robux upload fee to create this {assetType}. Do you want to continue?",
    'Body of the upload confirmation dialog; {price} is the Robux upload fee, {assetType} is the lowercased asset type name.',
    translationKey('Message.CreateAssetConfirmation', TranslationNamespace.AssetUpload),
    { price: `${uploadFee}`, assetType: assetTypeName },
  );

  // Page title: gated non-avatar-background uploads show "Create asset"; avatar background keeps its
  // dedicated "Create background" heading; everyone else sees the legacy "Upload Asset".
  const pageHeading =
    showCtaEnhancements && assetType !== Asset.AvatarBackground
      ? createAssetTitle
      : translate(pageHeadingByAsset[assetType] ?? 'Heading.CreateAsset');

  const getPrimaryButtonLabel = () => {
    if (showCtaEnhancements) {
      return translate('Action.Create');
    }
    return isPurchasable ? uploadButtonWithRobux(uploadFee) : translate('Action.UploadSimple');
  };

  const cancelButton = (
    <Button variant='Standard' size='Large' onClick={redirectBack} isDisabled={isAssetUploading}>
      {translate('Action.Cancel')}
    </Button>
  );

  const primaryButton = (
    <Button
      data-testid='upload-asset-button'
      variant='Emphasis'
      size='Large'
      onClick={handlePrimaryClick}
      isDisabled={
        (!isValidating && !isValid) ||
        disableUpload ||
        isGatePending ||
        isAssetUploading ||
        (isAudioRevampEnabled && !isAttestationComplete)
      }
      isLoading={isAssetUploading}>
      {getPrimaryButtonLabel()}
    </Button>
  );

  return (
    <div className='flex flex-col gap-xlarge width-full'>
      {getGroupId() !== null ? <GroupFeaturesStatus /> : null}
      <div className='flex flex-col gap-small'>
        <h1 className='text-heading-large content-emphasis margin-none'>{pageHeading}</h1>
        <HubMeta
          title={buildTitle(pageHeading)}
          breadcrumb={buildBreadcrumb(translate('Heading.Creations'), pageHeading)}
        />
      </div>
      <FormLayout
        preview={
          previewImageUrl !== null ? (
            <aside className='width-full large:[width:350px] large:shrink-0 large:sticky top-[16px]'>
              <AvatarBackgroundPreviewPanel imageUrl={previewImageUrl} />
            </aside>
          ) : null
        }>
        <div
          className={`flex flex-col gap-large width-full${showBackgroundPreview ? ' min-width-0' : ''}`}>
          {showAssetTypePicker ? (
            <AssetSelection
              selectionValue={selectAssetType}
              label={translate('Label.AssetType')}
              translateFunction={assetTypeTranslateFunction}
              listOfInputs={creatableAssetTypes}
              handleChange={handleAssetTypeChange}
            />
          ) : null}
          <p className='text-body-large content-emphasis margin-none'>
            {selectAssetType === Asset.AvatarBackground ? (
              translateHTML('Message.UploadAvatarBackgroundHint', [
                {
                  opening: 'linkStart',
                  closing: 'linkEnd',
                  content(chunks) {
                    return (
                      <Link
                        href={getInfoUrl(selectAssetType)}
                        target='_blank'
                        isExternal={false}
                        variant='Inline'
                        underline='always'>
                        {chunks}
                      </Link>
                    );
                  },
                },
              ])
            ) : (
              <>
                <span>
                  {selectAssetType === Asset.Audio || selectAssetType === Asset.Video
                    ? quotaMessage
                    : ''}
                </span>
                <Link
                  href={getInfoUrl(selectAssetType)}
                  aria-label={translate('Message.LearnMore')}
                  target='_blank'
                  isExternal={false}
                  variant='Inline'
                  underline='always'>
                  {translate('Message.LearnMore')}
                </Link>
              </>
            )}
          </p>
          {/* Mounted after the wait, since the uploader only reads droppedFile on mount. */}
          {isWaitingForGate ? null : (
            <AssetUploader
              data-testid='assetuploader'
              acceptedFileTypes={allowedAssetTypeFormats(selectAssetType)}
              onChange={handleFileChange}
              onRemove={handleReset}
              onReset={handleUploaderReset}
              maxFileSizeMB={maxFileSizeMB(selectAssetType)}
              durationLimit={maxDurationInSeconds(assetType)}
              maxResolutionLimit={maxResolution(assetType)}
              assetType={selectAssetType}
              droppedFile={droppedFile}
              onReject={showBackgroundPreview ? handleFileReject : undefined}
              showRejectionErrors={!showBackgroundPreview}
              isBackgroundPreviewEnabled={isBackgroundPreviewEnabled}
            />
          )}
          <div className='flex flex-col gap-large width-full small:[width:50%]'>
            <Controller
              name='name'
              control={control}
              rules={CreateAssetRegisterOptions.name}
              render={({ field }) => (
                <TextInput
                  {...field}
                  id='name'
                  size='Large'
                  isRequired
                  hasError={errors.name !== undefined}
                  label={translate('Label.Name')}
                  error={errors.name?.message ? translate(errors.name.message) : undefined}
                  helperText={getTextFieldMessage(50, getValues('name').length)}
                />
              )}
            />
            <Controller
              name='description'
              control={control}
              rules={CreateAssetRegisterOptions.description}
              render={({ field }) => (
                <TextArea
                  {...field}
                  rows={6}
                  size='Large'
                  required
                  id='description'
                  textareaClassName='[resize:none]'
                  hasError={errors.description !== undefined}
                  label={`${translate('Label.Description')} *`}
                  helperText={
                    errors.description && errors.description.message
                      ? translate(errors.description.message)
                      : getTextFieldMessage(1000, getValues('description').length)
                  }
                />
              )}
            />
          </div>
          {isAudioRevampEnabled ? (
            <div className='flex flex-col gap-small'>
              <span className='text-title-medium content-emphasis'>
                {translate('Label.ThumbnailOptional')}
              </span>
              <ThumbnailImageUploader
                ariaDescribedBy='audio-thumbnail-create-aria-description'
                imageType={thumbnailImageTypes}
                imageAltText={translate('Label.AudioThumbnail')}
                infoSection2={translate('Message.Moderation')}
                changeText={translate('Action.UploadSimple')}
                onChange={setThumbnailFile}
              />
            </div>
          ) : null}
          {isAudioRevampEnabled ? (
            <div>
              <AttestationSection
                descriptionKey='Description.AttestToOwnershipSubtitle'
                isEditMode={false}
                tosKey='Message.AttestationTOSAgreement'
                onAttestationChange={setIsAttestationComplete}
              />
            </div>
          ) : null}
          {showUploadFeeRow ? (
            <div className='flex items-center gap-small'>
              <span className='text-title-large content-emphasis'>{uploadFeeLabel}</span>
              <Icon name='icon-filled-robux' size='Medium' />
              <span className='text-title-large content-emphasis'>
                {new Intl.NumberFormat(locale).format(uploadFee)}
              </span>
              <Tooltip position='right-center' title={uploadFeeTooltip}>
                <TooltipTrigger asChild>
                  <IconButton
                    ariaLabel={uploadFeeTooltip}
                    icon='icon-regular-circle-i'
                    variant='Utility'
                    size='Small'
                  />
                </TooltipTrigger>
              </Tooltip>
            </div>
          ) : null}
          <div className='flex flex-col small:flex-row gap-small'>
            {showCtaEnhancements ? (
              <>
                {primaryButton}
                {cancelButton}
              </>
            ) : (
              <>
                {cancelButton}
                {primaryButton}
              </>
            )}
          </div>
          {fileRejectionErrorMsg ? (
            <span className='text-body-small content-system-alert'>{fileRejectionErrorMsg}</span>
          ) : null}
          {assetCreationErrorMsg ? (
            <span className='text-body-small content-system-alert'>{assetCreationErrorMsg}</span>
          ) : null}
        </div>
      </FormLayout>
      <Dialog
        open={isConfirmDialogShown}
        onOpenChange={setIsConfirmDialogShown}
        size='Medium'
        isModal
        hasMarginTop={false}
        hasCloseAffordance={false}>
        <DialogContent>
          <DialogBody>
            <DialogTitle className='text-heading-medium'>
              {showCtaEnhancements
                ? createConfirmTitle
                : translate('Heading.UploadForRobux', { price: `${uploadFee}` })}
            </DialogTitle>
            <p className='text-body-medium content-default'>
              {showCtaEnhancements
                ? createConfirmContent
                : translate('Message.AssetUploadWithRobuxConfirmation', { price: `${uploadFee}` })}
            </p>
          </DialogBody>
          <DialogFooter>
            <div className='flex justify-end gap-small width-full'>
              <Button
                variant='Emphasis'
                size='Medium'
                onClick={handleSubmit(onButtonSubmit)}
                isDisabled={isAssetUploading}
                isLoading={isAssetUploading}>
                {showCtaEnhancements
                  ? translate('Action.Create')
                  : translate('UploadWithRobux', { price: `${uploadFee}` })}
              </Button>
              <Button
                variant='Standard'
                size='Medium'
                onClick={() => setIsConfirmDialogShown(false)}
                isDisabled={isAssetUploading}>
                {translate('Action.Cancel')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CreateAssetForm;
