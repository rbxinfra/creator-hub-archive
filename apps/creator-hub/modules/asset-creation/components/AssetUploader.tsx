import type { FunctionComponent } from 'react';
import React, { useCallback, useState, useEffect, useMemo } from 'react';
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

export type FileRejections = {
  file: File;
  errors: FileRejectStatus[];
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

  const fileChangeButtonText = useMemo(() => {
    if (newAssetUrl || testAssetUrl) {
      return changeText ?? translate('Action.Change');
    }
    return uploadText ?? translate('Action.UploadSimple');
  }, [newAssetUrl, testAssetUrl, uploadText, changeText, translate]);

  const fileRemoveButtonText = useMemo(() => {
    if (newAssetUrl || testAssetUrl) {
      return removeText ?? translate('Action.Remove');
    }
    return '';
  }, [newAssetUrl, testAssetUrl, removeText, translate]);

  const fileExtensionInfoDisplay = useMemo(() => {
    if (fileErrors && fileErrors.length > 0) {
      return (
        <>
          {fileErrors.map((e) => {
            switch (e) {
              case FileRejectStatus.FileWrongType:
                return <span key={e}>{translate('Message.WrongFormatError')}</span>;
              case FileRejectStatus.FileTooBig:
                return (
                  <span key={e}>
                    {translate('Message.MaxSizeExceededError', {
                      maxFileSize: `${maxFileSizeMB}MB`,
                    })}
                  </span>
                );
              case FileRejectStatus.TooManyFiles:
              default:
                return null;
            }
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

  const handleRemoveFile = useCallback(() => {
    if (onRemove) {
      onRemove();
    }
    setNewAssetUrl(null);
    setCurrentFileName(null);
    setFileErrors(null);
  }, [onRemove]);

  const handleRejectedImage = useCallback((rejection: FileRejections) => {
    setFileErrors(rejection.errors);
  }, []);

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
        if (!acceptMimeTypes?.includes(file.type) && !isAcceptedByExtension) {
          rejectionStatus.push(FileRejectStatus.FileWrongType);
        }
        if (rejectionStatus.length > 0) {
          if (onReject) {
            onReject({
              file,
              errors: rejectionStatus,
            });
          }
          handleRejectedImage({
            file,
            errors: rejectionStatus,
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
          const url = URL.createObjectURL(acceptedFile);
          setNewAssetUrl(url);
          setCurrentFileName(acceptedFile.name);
          onChange(acceptedFile);
          setFileErrors(null);
        }
      } else {
        setNewAssetUrl(null);
        setCurrentFileName(null);
        setFileErrors(null);
      }
    },
    [
      acceptMimeTypes,
      acceptedFileTypes,
      assetType,
      handleRejectedImage,
      isTextDocumentEnabled,
      maxFileSizeMB,
      onChange,
      onReject,
    ],
  );

  const isAvatarBackground = assetType === Asset.AvatarBackground;
  const placeholderAspectClass = isAvatarBackground ? 'aspect-16-9' : 'aspect-1-1';
  // Preserve the tile footprint in the row; the image itself scales inside it.
  const previewSizeClass = isAvatarBackground
    ? '[width:240px] max-width-full shrink-0'
    : '[width:150px] max-width-full shrink-0';

  const imageContent = newAssetUrl ? (
    <div
      data-testid='asset-preview-tile'
      className={`${placeholderAspectClass} ${previewSizeClass} radius-medium clip bg-surface-100`}>
      <img
        src={newAssetUrl}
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
