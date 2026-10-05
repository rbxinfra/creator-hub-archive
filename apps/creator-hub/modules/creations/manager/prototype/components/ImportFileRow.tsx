import { memo, useEffect, useMemo, type FunctionComponent } from 'react';
import {
  Button,
  Icon,
  IconButton,
  ProgressCircle,
  StatusIndicator,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import type { TStatusIndicatorColor } from '@rbx/foundation-ui';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import type { ImportFile, ImportFileStatus, ImportableFileType } from '../importStore';
import type { ImportQueueTranslations } from '../useImportQueueTranslations';

const STATUS_INDICATOR_COLORS: Record<ImportFileStatus, TStatusIndicatorColor> = {
  queued: 'Neutral',
  invalid: 'Alert',
  invalid_file_type: 'Alert',
  ready: 'Emphasis',
  importing: 'Warning',
  processing: 'Warning',
  uploaded: 'Success',
  moderation_pending: 'Warning',
  approved: 'Success',
  failed: 'Alert',
};

const FILE_TYPE_ICONS: Record<
  ImportableFileType,
  | 'icon-regular-image'
  | 'icon-regular-speaker'
  | 'icon-regular-video-camera'
  | 'icon-regular-page'
  | 'icon-regular-file-box'
> = {
  image: 'icon-regular-image',
  audio: 'icon-regular-speaker',
  video: 'icon-regular-video-camera',
  text: 'icon-regular-page',
  unknown: 'icon-regular-file-box',
};

function isCompletedStatus(status: ImportFileStatus): boolean {
  return status === 'uploaded' || status === 'moderation_pending' || status === 'approved';
}

function hasCompletedUpload(status: ImportFileStatus): boolean {
  return status === 'processing' || isCompletedStatus(status);
}

function useImagePreviewUrl(file: ImportFile): string | undefined {
  const previewUrl = useMemo(
    () =>
      file.fileType === 'image' && file.file.size > 0 ? URL.createObjectURL(file.file) : undefined,
    [file.file, file.fileType],
  );

  useEffect(() => {
    return () => {
      if (previewUrl != null) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  return previewUrl;
}

function getRowStatusLabel(
  file: ImportFile,
  translations: ImportQueueTranslations,
  isUnaffordable: boolean,
): string {
  if (file.status === 'invalid_file_type') {
    return translations.statusLabels.invalid_file_type;
  }
  if (file.errorType != null) {
    return translations.errorLabels[file.errorType](file.errorParameters);
  }
  if (isUnaffordable) {
    return translations.insufficientRobux;
  }
  return translations.statusLabels[file.status];
}

type ImportAssetLockupProps = {
  file: ImportFile;
  isUnaffordable: boolean;
  translations: ImportQueueTranslations;
};

const ImportAssetLockup: FunctionComponent<ImportAssetLockupProps> = ({
  file,
  isUnaffordable,
  translations,
}) => {
  const previewUrl = useImagePreviewUrl(file);
  const extension = file.extension.replace(/^\./, '').toLowerCase();
  const metadata = translations.fileMetadata(
    translations.fileTypeLabels[file.fileType],
    extension,
    file.fileSize,
  );
  const showStatusLine = !isCompletedStatus(file.status);
  const isUploadingStatus =
    file.errorType == null && !isUnaffordable && file.status === 'importing';
  const statusIndicatorColor =
    file.errorType != null || isUnaffordable ? 'Alert' : STATUS_INDICATOR_COLORS[file.status];

  return (
    <div className='flex items-center gap-medium grow-1 min-width-0'>
      <div className='size-1200 radius-small bg-shift-200 flex items-center justify-center shrink-0 clip'>
        {previewUrl != null ? (
          <img src={previewUrl} alt='' className='size-full [object-fit:contain]' />
        ) : (
          <Icon name={FILE_TYPE_ICONS[file.fileType]} size='Medium' className='content-muted' />
        )}
      </div>

      <div className='flex flex-col gap-xxsmall min-width-0 grow-1'>
        <span className='text-body-medium content-emphasis min-width-0'>{file.displayName}</span>
        <span className='text-body-small content-muted'>{metadata}</span>
        {file.assetId != null && (
          <div className='flex items-center gap-xxsmall min-width-0'>
            <Tooltip position='top-center' title={translations.clickToCopyAssetId}>
              <TooltipTrigger asChild>
                <Button
                  variant='Link'
                  size='XSmall'
                  className='text-no-wrap !text-body-small !padding-x-none !bg-none !content-emphasis [&>div[role=presentation]]:!bg-none [&>div[role=presentation]]:!transition-none'
                  onClick={() => {
                    void navigator.clipboard?.writeText(String(file.assetId));
                  }}>
                  {translations.assetId(file.assetId)}
                </Button>
              </TooltipTrigger>
            </Tooltip>
            <IconButton
              as='a'
              ariaLabel={translations.configure}
              className='shrink-0 [&_.icon]:content-muted'
              href={dashboard.getConfigureCreatorStoreItemUrl(file.assetId)}
              icon='icon-regular-arrow-up-right-from-square'
              rel='noopener noreferrer'
              size='XSmall'
              target='_blank'
              variant='Utility'
            />
          </div>
        )}
        {showStatusLine && (
          <div className='flex items-center gap-xsmall text-body-small content-default min-width-0'>
            {!isUploadingStatus && (
              <StatusIndicator aria-hidden color={statusIndicatorColor} size='Small' />
            )}
            <span className='min-width-0'>
              {getRowStatusLabel(file, translations, isUnaffordable)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export type ImportFileRowProps = {
  disabled: boolean;
  file: ImportFile;
  isUnaffordable: boolean;
  onRemoveFile: (fileId: string) => void;
  translations: ImportQueueTranslations;
};

const ImportFileRow: FunctionComponent<ImportFileRowProps> = ({
  disabled,
  file,
  isUnaffordable,
  onRemoveFile,
  translations,
}) => {
  return (
    <div className='flex items-center gap-small padding-x-small min-height-1800 [border-bottom:var(--stroke-thin)_solid_var(--color-stroke-default)] last:stroke-none hover:bg-shift-100'>
      <ImportAssetLockup file={file} isUnaffordable={isUnaffordable} translations={translations} />
      {file.status === 'importing' && (
        <ProgressCircle
          variant='Indeterminate'
          size='Small'
          ariaLabel={translations.fileUploadProgress}
          className='shrink-0'
        />
      )}
      {hasCompletedUpload(file.status) && (
        <Icon
          name='icon-regular-circle-check'
          size='Small'
          className='content-system-success shrink-0'
          aria-label={translations.statusLabels[file.status]}
        />
      )}
      <Tooltip position='top-center' title={translations.removeFromQueue}>
        <TooltipTrigger asChild>
          <IconButton
            ariaLabel={translations.removeFromQueue}
            className='shrink-0 [&_.icon]:content-muted'
            icon='icon-regular-trash-can'
            isDisabled={disabled || file.status === 'importing'}
            size='XSmall'
            variant='Utility'
            onClick={() => onRemoveFile(file.id)}
          />
        </TooltipTrigger>
      </Tooltip>
    </div>
  );
};

export default memo(ImportFileRow);
