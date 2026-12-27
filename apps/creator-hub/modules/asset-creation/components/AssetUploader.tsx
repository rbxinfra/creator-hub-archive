import type { FunctionComponent } from 'react';
import React, { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Button, Icon, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useTextDocumentGate from '@modules/creations/home/hooks/useTextDocumentGate';
import { Asset } from '@modules/miscellaneous/common';
import { FileUploadBase } from '@modules/miscellaneous/components';
import { bytesPerMB } from '@modules/miscellaneous/components/uploaders/constants/size';
import FileRejectStatus from '@modules/miscellaneous/components/uploaders/enums/FileRejectStatus';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { assetTypeInfoTextMessage } from '../constants/AssetTypeConstants';
import {
  fileTypeToMimeTypes,
  assetTypeToMimeCategory,
  imagePreviewRequiredAssetTypes,
} from '../constants/commonConstants';
import useDisplayImageUrl from '../hooks/useDisplayImageUrl';
import type { TgaDimensions } from '../utils/tga';
import { isTgaFile, readTgaDimensions } from '../utils/tga';
import { loadImage } from './avatarBackgroundPreview/utils/canvas';

export type FileRejections = {
  file: File;
  errors: FileRejectStatus[];
};

const AVATAR_BACKGROUND_WIDTH = 2560;
const AVATAR_BACKGROUND_HEIGHT = 1440;

const readDecodedImageDimensions = async (file: File): Promise<TgaDimensions> => {
  // Safari 12-14 have no createImageBitmap.
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dimensions;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    return { width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

/** Image width and height; null when they can't be read, leaving the check to the backend. */
const getImageDimensions = async (file: File): Promise<TgaDimensions | null> => {
  if (isTgaFile(file)) {
    return readTgaDimensions(file);
  }
  try {
    return await readDecodedImageDimensions(file);
  } catch {
    return null;
  }
};

/**
 * Why a background that passed the type and size checks is rejected, or null when it is accepted.
 * Images the browser can't decode are left to the backend, but a TGA file with an unreadable
 * header isn't a TGA file at all.
 */
const getAvatarBackgroundRejection = async (file: File): Promise<FileRejectStatus | null> => {
  const dimensions = await getImageDimensions(file);
  if (dimensions === null) {
    return isTgaFile(file) ? FileRejectStatus.FileWrongType : null;
  }
  return dimensions.width !== AVATAR_BACKGROUND_WIDTH ||
    dimensions.height !== AVATAR_BACKGROUND_HEIGHT
    ? FileRejectStatus.InvalidDimensions
    : null;
};

export const getFileRejectMessage = (
  status: FileRejectStatus,
  translate: ReturnType<typeof useTranslation>['translate'],
  maxFileSizeMB: number | null | undefined,
): string | null => {
  switch (status) {
    case FileRejectStatus.FileWrongType:
      return translate('Message.WrongFormatError');
    case FileRejectStatus.FileTooBig:
      return translate('Message.MaxSizeExceededError', { maxFileSize: `${maxFileSizeMB}MB` });
    case FileRejectStatus.InvalidDimensions:
      return translate('Message.AvatarBackgroundInvalidDimensions');
    case FileRejectStatus.TooManyFiles:
    default:
      return null;
  }
};

export type AssetUploaderProps = {
  maxFileSizeMB?: number | null;
  // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
  // responsible for triaging issue.
  ariaDescribedBy?: string;
  acceptedFileTypes: string[] | undefined;
  durationLimit: number | null;
  maxResolutionLimit: string | null;
  onChange: (file: File | null) => void;
  onReject?: (rejection: FileRejections) => void;
  /** When false, rejections are only reported through onReject; the parent shows the message. */
  showRejectionErrors?: boolean;
  /** Turns on the avatar background size and TGA checks; off keeps the earlier upload behavior. */
  isBackgroundPreviewEnabled?: boolean;
  onRemove?: () => void;
  onReset?: () => void;
  testAssetUrl?: string;
  uploadText?: string;
  changeText?: string;
  removeText?: string;
  infoText?: string;
  assetType: Asset;
  droppedFile: File | undefined;
};

const AssetUploader: FunctionComponent<React.PropsWithChildren<AssetUploaderProps>> = (props) => {
  const [fileErrors, setFileErrors] = useState<FileRejectStatus[] | null>(null);
  const [shouldShowPreview, setShouldShowPreview] = useState<boolean>(false);
  const [newAssetUrl, setNewAssetUrl] = useState<string | null>(null);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const { translate, translateHTML } = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const isTextDocumentEnabled = useTextDocumentGate();

  const {
    maxFileSizeMB,
    acceptedFileTypes,
    durationLimit,
    maxResolutionLimit,
    onChange,
    onRemove,
    onReject,
    showRejectionErrors = true,
    isBackgroundPreviewEnabled = false,
    onReset,
    testAssetUrl,
    changeText,
    removeText,
    uploadText,
    infoText,
    assetType,
    droppedFile,
  } = props;

  const acceptMimeTypes = useMemo(
    () =>
      acceptedFileTypes?.reduce<string[]>((prev, type) => {
        if (type === 'mov') {
          prev.push('video/quicktime');
        }
        if (type in fileTypeToMimeTypes) {
          fileTypeToMimeTypes[type].forEach((item) => prev.push(item));
        } else {
          prev.push(`${assetTypeToMimeCategory[assetType]}/${type}`);
        }
        return prev;
      }, []),
    [acceptedFileTypes, assetType],
  );

  const isAvatarBackground = assetType === Asset.AvatarBackground;
  const hasBackgroundChecks = isAvatarBackground && isBackgroundPreviewEnabled;
  // With the background checks on, the tile URL is created and revoked by useDisplayImageUrl.
  const [backgroundTileFile, setBackgroundTileFile] = useState<File | null>(null);
  const backgroundTileUrl = useDisplayImageUrl(hasBackgroundChecks ? backgroundTileFile : null);
  const tileUrl = hasBackgroundChecks ? backgroundTileUrl : newAssetUrl;

  const clearTile = useCallback(() => {
    setNewAssetUrl(null);
    setBackgroundTileFile(null);
  }, []);

  const fileChangeButtonText = useMemo(() => {
    if (tileUrl || testAssetUrl) {
      return changeText ?? translate('Action.Change');
    }
    return uploadText ?? translate('Action.UploadSimple');
  }, [tileUrl, testAssetUrl, uploadText, changeText, translate]);

  const fileRemoveButtonText = useMemo(() => {
    if (tileUrl || testAssetUrl) {
      return removeText ?? translate('Action.Remove');
    }
    return '';
  }, [tileUrl, testAssetUrl, removeText, translate]);

  const fileExtensionInfoDisplay = useMemo(() => {
    if (fileErrors && fileErrors.length > 0) {
      return (
        <>
          {fileErrors.map((e) => {
            const message = getFileRejectMessage(e, translate, maxFileSizeMB);
            return message ? <span key={e}>{message}</span> : null;
          })}
        </>
      );
    }
    return `${translate('Label.Format')} ${acceptedFileTypes?.map((type) => `*.${type}`).join(', ')}`;
  }, [translate, fileErrors, acceptedFileTypes, maxFileSizeMB]);

  const assetTypeSpecificInfoSection = useMemo(() => {
    if (infoText) {
      return infoText;
    }

    // Pending key: not yet registered in Translations Hub. Use English fallback locally/sitetest.
    if (assetType === Asset.AvatarBackground) {
      return tPendingTranslation(
        'Background uploads must be exactly 2560x1440 without alpha channel.',
        'Helper text under the Avatar Background upload button stating exact dimensions and no alpha channel',
        translationKey(
          'Message.AvatarBackgroundUploadRequirements',
          TranslationNamespace.AssetUpload,
        ),
      );
    }

    const typeSpecificMessage = assetTypeInfoTextMessage[assetType];
    if (typeSpecificMessage != null) {
      return translate(typeSpecificMessage);
    }
    return null;
  }, [infoText, assetType, translate, tPendingTranslation]);

  const durationLimitText = useMemo(() => {
    if (durationLimit != null && durationLimit > 0) {
      // Convert duration to minutes if possible.
      if (durationLimit > 60 && durationLimit % 60 === 0) {
        return translate('Message.DurationLimitMinutesText', {
          maxDurationMinutes: (durationLimit / 60).toString() ?? '',
        });
      }

      return translate('Message.DurationLimitText', {
        maxDuration: durationLimit.toString() ?? '',
      });
    }
    return null;
    // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
    // responsible for triaging issue.
  }, [durationLimit, translate]);

  const resolutionInfoText = useMemo(() => {
    return maxResolutionLimit
      ? translate('Message.MaxResolutionLimitText', {
          maxResolution: maxResolutionLimit ?? '',
        })
      : null;
    // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
    // responsible for triaging issue.
  }, [maxResolutionLimit, translate]);

  const attachmentLimitText = useMemo(() => {
    if (!maxFileSizeMB) {
      return null;
    }

    return (
      <span>
        <span>
          {translate('Message.AttachmentSizeLimit', {
            maxAttachmentSize: maxFileSizeMB.toString(),
          })}
        </span>

        {assetType === Asset.Video && (
          <span>
            <span>{'. '}</span>
            <span>
              {translateHTML(
                'Label.UseAssetManagerInStudio',
                [
                  {
                    opening: 'aStart',
                    closing: 'aEnd',
                    content(chunks) {
                      return (
                        <Link
                          href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/ui/video-frames#upload`}
                          target='_blank'
                          isExternal={false}
                          variant='Inline'
                          underline='always'>
                          {chunks}
                        </Link>
                      );
                    },
                  },
                ],
                { byteLimit: '3.75GB' },
              )}
            </span>
          </span>
        )}
      </span>
    );
  }, [maxFileSizeMB, assetType, translate, translateHTML]);

  const latestFileRef = useRef<File | null>(null);

  const handleRemoveFile = useCallback(() => {
    if (onRemove) {
      onRemove();
    }
    latestFileRef.current = null;
    clearTile();
    setCurrentFileName(null);
    setFileErrors(null);
  }, [onRemove, clearTile]);

  const rejectFile = useCallback(
    (rejection: FileRejections) => {
      // A rejected background replaces the earlier pick, so nothing stale stays selected.
      // onChange(null) runs before onReject so a parent clearing its error on change keeps the new one.
      if (hasBackgroundChecks) {
        clearTile();
        setCurrentFileName(null);
        onChange(null);
      }
      onReject?.(rejection);
      setFileErrors(showRejectionErrors ? rejection.errors : null);
    },
    [hasBackgroundChecks, clearTile, onChange, onReject, showRejectionErrors],
  );

  const acceptFile = useCallback(
    (file: File) => {
      if (hasBackgroundChecks) {
        setBackgroundTileFile(file);
      } else {
        setNewAssetUrl(URL.createObjectURL(file));
      }
      setCurrentFileName(file.name);
      onChange(file);
      setFileErrors(null);
    },
    [hasBackgroundChecks, onChange],
  );

  // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
  // responsible for triaging issue.
  const handleChange = useCallback(
    (files: FileList | File | null) => {
      if (files !== null) {
        let file: File | null;

        if (files instanceof FileList && files.length > 0) {
          file = files.item(0);
          if (file == null) {
            return;
          }
        } else if (files instanceof File) {
          file = files;
        } else {
          return;
        }

        const rejectionStatus: FileRejectStatus[] = [];
        if (maxFileSizeMB && file.size > maxFileSizeMB * bytesPerMB) {
          rejectionStatus.push(FileRejectStatus.FileTooBig);
        }
        const fileExtension = file.name.split('.').pop()?.toLowerCase() ?? '';
        // Browsers often report an empty MIME type for text files (e.g. .md on Windows), so text
        // document uploads fall back to the file extension.
        const isAcceptedByExtension =
          isTextDocumentEnabled === true &&
          assetType === Asset.TextDocument &&
          file.type === '' &&
          acceptedFileTypes?.includes(fileExtension) === true;
        // TGA has no MIME type registered on many systems; its header decides whether it is one.
        const hasGenericTgaType =
          hasBackgroundChecks &&
          fileExtension === 'tga' &&
          (file.type === '' || file.type === 'application/octet-stream');
        if (!acceptMimeTypes?.includes(file.type) && !isAcceptedByExtension && !hasGenericTgaType) {
          rejectionStatus.push(FileRejectStatus.FileWrongType);
        }
        latestFileRef.current = file;
        if (rejectionStatus.length > 0) {
          rejectFile({ file, errors: rejectionStatus });
        } else if (hasBackgroundChecks) {
          const selectedFile = file;
          // Drop the previous pick right away so it can't be submitted while this one is checked.
          clearTile();
          setCurrentFileName(null);
          setFileErrors(null);
          onChange(null);
          void getAvatarBackgroundRejection(selectedFile).then((rejection) => {
            if (latestFileRef.current !== selectedFile) {
              return;
            }
            if (rejection !== null) {
              rejectFile({ file: selectedFile, errors: [rejection] });
              return;
            }
            const acceptedFile = hasGenericTgaType
              ? new File([selectedFile], selectedFile.name, {
                  type: fileTypeToMimeTypes.tga?.[0] ?? '',
                  lastModified: selectedFile.lastModified,
                })
              : selectedFile;
            latestFileRef.current = acceptedFile;
            acceptFile(acceptedFile);
          });
        } else {
          // Re-type extension-accepted files so the upload request carries a real content type
          // instead of the browser's application/octet-stream default.
          const acceptedFile = isAcceptedByExtension
            ? new File([file], file.name, {
                type: fileTypeToMimeTypes[fileExtension]?.[0] ?? '',
                lastModified: file.lastModified,
              })
            : file;
          acceptFile(acceptedFile);
        }
      } else {
        latestFileRef.current = null;
        clearTile();
        setCurrentFileName(null);
        setFileErrors(null);
      }
    },
    [
      acceptFile,
      acceptMimeTypes,
      acceptedFileTypes,
      assetType,
      clearTile,
      hasBackgroundChecks,
      isTextDocumentEnabled,
      maxFileSizeMB,
      onChange,
      rejectFile,
    ],
  );

  // A file picked before the preview flag loaded skipped the background checks, so check it now.
  const hadBackgroundChecksRef = useRef<boolean>(hasBackgroundChecks);
  useEffect(() => {
    const hasTurnedOn = hasBackgroundChecks && !hadBackgroundChecksRef.current;
    hadBackgroundChecksRef.current = hasBackgroundChecks;
    if (hasTurnedOn && latestFileRef.current) {
      handleChange(latestFileRef.current);
    }
  }, [hasBackgroundChecks, handleChange]);

  const placeholderAspectClass = isAvatarBackground ? 'aspect-16-9' : 'aspect-1-1';
  // Preserve the tile footprint in the row; the image itself scales inside it.
  const previewSizeClass = isAvatarBackground
    ? '[width:240px] max-width-full shrink-0'
    : '[width:150px] max-width-full shrink-0';

  const imageContent = tileUrl ? (
    <div
      data-testid='asset-preview-tile'
      className={`${placeholderAspectClass} ${previewSizeClass} radius-medium clip bg-surface-100`}>
      <img
        src={tileUrl}
        alt={tPendingTranslation(
          'Preview',
          'Alt text for the uploaded asset image preview, read by screen readers',
          translationKey('Label.Preview', TranslationNamespace.AssetUpload),
        )}
        className='width-full height-full [object-fit:contain] block'
      />
    </div>
  ) : (
    <FileUploadBase
      className='width-full'
      accept={acceptedFileTypes?.map((type) => `.${type}`).join(',') ?? ''}
      size={maxFileSizeMB ? maxFileSizeMB * bytesPerMB : undefined}
      onChange={handleChange}>
      {(onClick) => (
        // oxlint-disable-next-line react/forbid-elements -- Custom styled clickable upload area; no Foundation control (Button/IconButton/Tile) renders this full-bleed, aspect-ratio pressable surface without imposing its own layout.
        <button
          type='button'
          data-testid='asset-upload-tile'
          aria-label={uploadText ?? translate('Action.UploadSimple')}
          onClick={onClick}
          className={`${placeholderAspectClass} ${previewSizeClass} flex items-center justify-center radius-medium clip stroke-none cursor-pointer bg-surface-100 hover:bg-surface-200 active:bg-surface-300 focus-visible:outline-focus`}>
          <Icon name='icon-regular-circle-plus' size='Large' />
        </button>
      )}
    </FileUploadBase>
  );

  const handleReset = useCallback(() => {
    if (onReset) {
      onReset();
    }
    handleChange(null);
  }, [handleChange, onReset]);

  useEffect(() => {
    if (!(shouldShowPreview && imagePreviewRequiredAssetTypes.has(assetType))) {
      handleReset();
    }
    setShouldShowPreview(imagePreviewRequiredAssetTypes.has(assetType));
    if (droppedFile != null) {
      handleChange(droppedFile);
    }
    // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
    // responsible for triaging issue.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- See comment above.
  }, [assetType]);

  return (
    <div className='flex flex-col small:flex-row items-start justify-start gap-medium width-fit max-width-full'>
      {shouldShowPreview ? imageContent : null}
      <div className='flex flex-col gap-small width-fit shrink-0'>
        <div className='flex gap-small'>
          <FileUploadBase
            accept={acceptedFileTypes?.map((type) => `.${type}`).join(',') ?? ''}
            size={maxFileSizeMB ? maxFileSizeMB * bytesPerMB : undefined}
            onChange={handleChange}>
            {(onClick: () => void) => (
              <Button type='button' size='Medium' variant='Standard' onClick={onClick}>
                {fileChangeButtonText}
              </Button>
            )}
          </FileUploadBase>
          {fileRemoveButtonText && (
            <Button type='button' size='Medium' variant='Standard' onClick={handleRemoveFile}>
              {fileRemoveButtonText}
            </Button>
          )}
        </div>
        <div className='flex flex-col gap-xxsmall text-body-medium content-default'>
          {currentFileName ? (
            <span>{translate('Message.CurrentlySelectedFile', { filename: currentFileName })}</span>
          ) : null}
          {fileErrors === null && fileExtensionInfoDisplay ? (
            <span>{fileExtensionInfoDisplay}</span>
          ) : null}
          {assetTypeSpecificInfoSection ? <span>{assetTypeSpecificInfoSection}</span> : null}
          {attachmentLimitText ? <span>{attachmentLimitText}</span> : null}
          {shouldShowPreview ? <span>{translate('Message.Moderation')}</span> : null}
          {durationLimitText ? (
            <span data-testid='durationLimitText'>{durationLimitText}</span>
          ) : null}
          {resolutionInfoText ? (
            <span data-testid='resolutionInfoText'>{resolutionInfoText}</span>
          ) : null}
          {fileErrors !== null ? (
            <span className='content-system-alert'>{fileExtensionInfoDisplay}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default AssetUploader;
