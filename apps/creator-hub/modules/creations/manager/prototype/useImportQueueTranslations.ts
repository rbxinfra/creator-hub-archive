import { useMemo, type ReactNode } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type {
  ImportFileError,
  ImportFileErrorParameters,
  ImportFileStatus,
  ImportableFileType,
} from './importStore';

const BYTES_PER_KILOBYTE = 1024;
const BYTES_PER_MEGABYTE = BYTES_PER_KILOBYTE * BYTES_PER_KILOBYTE;

type ImportQueueTranslationFunctions = Pick<
  ReturnType<typeof useTranslationWrapper>,
  'tPendingHtmlTranslation' | 'tPendingTranslation' | 'translateWithNamespace'
>;

const buildImportQueueTranslations = ({
  tPendingHtmlTranslation,
  tPendingTranslation,
  translateWithNamespace,
}: ImportQueueTranslationFunctions) => {
  const fileTypeLabels: Record<ImportableFileType, string> = {
    image: tPendingTranslation(
      'Image',
      'File type label for an image in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.FileType.Image', TranslationNamespace.Creations),
    ),
    audio: tPendingTranslation(
      'Audio',
      'File type label for audio in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.FileType.Audio', TranslationNamespace.Creations),
    ),
    video: tPendingTranslation(
      'Video',
      'File type label for video in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.FileType.Video', TranslationNamespace.Creations),
    ),
    // "Text" matches the development items inventory tab for text documents.
    text: tPendingTranslation(
      'Text',
      'File type label for a text document in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.FileType.Text', TranslationNamespace.Creations),
    ),
    unknown: tPendingTranslation(
      'Unknown',
      'File type label for an unsupported file in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.FileType.Unknown', TranslationNamespace.Creations),
    ),
  };

  const errorLabels: Record<ImportFileError, (parameters?: ImportFileErrorParameters) => string> = {
    missing_creator_scope: () =>
      tPendingTranslation(
        'No creator/inventory scope specified. Ensure you are logged in.',
        'Error shown when a file cannot be uploaded because no creator scope is available.',
        translationKey('Message.BulkUpload.MissingCreatorScope', TranslationNamespace.Creations),
      ),
    unsupported_asset_type: () =>
      tPendingTranslation(
        'Unsupported asset type for upload',
        'Error shown when a file maps to an unsupported asset type.',
        translationKey('Message.BulkUpload.UnsupportedAssetType', TranslationNamespace.Creations),
      ),
    missing_asset_id: () =>
      tPendingTranslation(
        'Upload completed but no asset ID returned.',
        'Error shown when an upload operation completes without returning an asset ID.',
        translationKey('Message.BulkUpload.MissingAssetId', TranslationNamespace.Creations),
      ),
    unsupported_file_type: (parameters) =>
      tPendingTranslation(
        'Unsupported file type: {extension}',
        'Error shown for a file extension that bulk asset upload does not support.',
        translationKey('Message.BulkUpload.UnsupportedFileType', TranslationNamespace.Creations),
        { extension: parameters?.extension ?? '—' },
      ),
    file_too_large: (parameters) =>
      tPendingTranslation(
        'File too large ({fileSizeMB} MB). Maximum is {maxFileSizeMB} MB.',
        'Error shown when a file exceeds the size limit for its asset type.',
        translationKey('Message.BulkUpload.FileTooLarge', TranslationNamespace.Creations),
        {
          fileSizeMB: new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
            parameters?.fileSizeMB ?? 0,
          ),
          maxFileSizeMB: new Intl.NumberFormat().format(parameters?.maxFileSizeMB ?? 0),
        },
      ),
    empty_file: () =>
      tPendingTranslation(
        'File is empty (0 bytes).',
        'Error shown when an empty file is added to the bulk asset upload queue.',
        translationKey('Message.BulkUpload.EmptyFile', TranslationNamespace.Creations),
      ),
    upload_failed: () =>
      tPendingTranslation(
        'Upload failed. Try again.',
        'Error shown when a bulk asset upload request fails.',
        translationKey('Message.BulkUpload.UploadFailed', TranslationNamespace.Creations),
      ),
  };

  const fileSizeUnits = {
    bytes: tPendingTranslation(
      'B',
      'Abbreviated byte unit in bulk upload file metadata.',
      translationKey('Label.BulkUpload.FileSizeUnit.Bytes', TranslationNamespace.Creations),
    ),
    kilobytes: tPendingTranslation(
      'KB',
      'Abbreviated kilobyte unit in bulk upload file metadata.',
      translationKey('Label.BulkUpload.FileSizeUnit.Kilobytes', TranslationNamespace.Creations),
    ),
    megabytes: tPendingTranslation(
      'MB',
      'Abbreviated megabyte unit in bulk upload file metadata.',
      translationKey('Label.BulkUpload.FileSizeUnit.Megabytes', TranslationNamespace.Creations),
    ),
  };

  const statusLabels: Record<ImportFileStatus, string> = {
    queued: tPendingTranslation(
      'Queued',
      'Status for a file waiting in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.Status.Queued', TranslationNamespace.Creations),
    ),
    invalid: tPendingTranslation(
      'Invalid',
      'Status for an invalid file in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.Status.Invalid', TranslationNamespace.Creations),
    ),
    invalid_file_type: tPendingTranslation(
      'Invalid file type',
      'Status for a file whose type is not supported by bulk asset upload.',
      translationKey('Label.BulkUpload.Status.InvalidFileType', TranslationNamespace.Creations),
    ),
    ready: tPendingTranslation(
      'Ready',
      'Status for a file ready to upload.',
      translationKey('Label.BulkUpload.Status.Ready', TranslationNamespace.Creations),
    ),
    importing: tPendingTranslation(
      'Uploading',
      'Status for a file that is currently uploading.',
      translationKey('Label.BulkUpload.Status.Uploading', TranslationNamespace.Creations),
    ),
    processing: tPendingTranslation(
      'Processing',
      'Status for an accepted upload that is still processing.',
      translationKey('Label.BulkUpload.Status.Processing', TranslationNamespace.Creations),
    ),
    uploaded: tPendingTranslation(
      'Uploaded',
      'Status for a file that finished uploading.',
      translationKey('Label.BulkUpload.Status.Uploaded', TranslationNamespace.Creations),
    ),
    moderation_pending: tPendingTranslation(
      'Moderation pending',
      'Status for an uploaded asset awaiting moderation.',
      translationKey('Label.BulkUpload.Status.ModerationPending', TranslationNamespace.Creations),
    ),
    approved: tPendingTranslation(
      'Available',
      'Status for an uploaded asset that is available.',
      translationKey('Label.BulkUpload.Status.Available', TranslationNamespace.Creations),
    ),
    failed: tPendingTranslation(
      'Failed',
      'Status for a file that failed to upload.',
      translationKey('Label.BulkUpload.Status.Failed', TranslationNamespace.Creations),
    ),
  };

  return {
    addFiles: tPendingTranslation(
      'Add files',
      'Button that adds more files to the bulk asset upload queue.',
      translationKey('Action.BulkUpload.AddFiles', TranslationNamespace.Creations),
    ),
    addFilesToImport: tPendingTranslation(
      'Add files to upload',
      'Heading for an empty bulk asset upload drop zone.',
      translationKey('Heading.BulkUpload.AddFilesToUpload', TranslationNamespace.Creations),
    ),
    allTypes: tPendingTranslation(
      'All types',
      'Dropdown option that shows all file types in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.AllTypes', TranslationNamespace.Creations),
    ),
    applySettingsToMatchingFiles: tPendingTranslation(
      'Apply settings to matching files',
      'Accessible label for applying one file configuration to matching files.',
      translationKey('Action.BulkUpload.ApplySettingsToMatching', TranslationNamespace.Creations),
    ),
    assetId: (assetId: number) =>
      tPendingTranslation(
        'ID {assetId}',
        'Asset ID shown after a file finishes uploading; {assetId} is the numeric identifier.',
        translationKey('Label.BulkUpload.AssetIdValue', TranslationNamespace.Creations),
        { assetId: String(assetId) },
      ),
    browseFiles: tPendingTranslation(
      'Browse files',
      'Button that opens a file picker for bulk asset upload.',
      translationKey('Action.BulkUpload.BrowseFiles', TranslationNamespace.Creations),
    ),
    browseFolder: tPendingTranslation(
      'Browse folders',
      'Button that opens a folder picker for bulk asset upload.',
      translationKey('Action.BulkUpload.BrowseFolder', TranslationNamespace.Creations),
    ),
    clearFileSearch: tPendingTranslation(
      'Clear file search',
      'Accessible label for clearing the file search.',
      translationKey('Action.BulkUpload.ClearSearch', TranslationNamespace.Creations),
    ),
    clearQueue: tPendingTranslation(
      'Clear queue',
      'Button that removes all files from the bulk asset upload queue.',
      translationKey('Action.BulkUpload.ClearQueue', TranslationNamespace.Creations),
    ),
    clickToCopyAssetId: tPendingTranslation(
      'Click to copy asset ID',
      'Tooltip for an uploaded asset ID that can be copied.',
      translationKey('Label.BulkUpload.CopyAssetIdTooltip', TranslationNamespace.Creations),
    ),
    configure: translateWithNamespace(TranslationNamespace.Controls, 'Action.Configure'),
    close: translateWithNamespace(TranslationNamespace.Controls, 'Action.Close'),
    buyMoreRobux: tPendingTranslation(
      'Buy more Robux',
      'Link to the Robux purchase page from the bulk upload insufficient-funds tooltip.',
      translationKey('Action.BulkUpload.BuyMoreRobux', TranslationNamespace.Creations),
    ),
    closeAssetImporter: tPendingTranslation(
      'Close asset uploader',
      'Accessible label for closing the bulk asset uploader.',
      translationKey('Action.BulkUpload.CloseUploader', TranslationNamespace.Creations),
    ),
    confirmAndImport: (cost: string, icon: ReactNode) =>
      tPendingHtmlTranslation(
        'Upload for {icon} {cost}',
        'Confirm button that starts a paid bulk upload; {icon} is the Robux icon and {cost} is the formatted amount.',
        translationKey('Action.BulkUpload.UploadForCost', TranslationNamespace.Creations),
        null,
        { cost, icon },
      ),
    confirmUploadCosts: tPendingTranslation(
      'Confirm upload costs',
      'Heading for the upload fee confirmation sheet.',
      translationKey('Heading.BulkUpload.ConfirmCosts', TranslationNamespace.Creations),
    ),
    costConfirmationDescription: tPendingTranslation(
      'Some assets in your queue require Robux to upload.',
      'Description shown before confirming bulk asset upload fees.',
      translationKey('Description.BulkUpload.ConfirmCosts', TranslationNamespace.Creations),
    ),
    dropFilesHere: tPendingTranslation(
      'Drop files here',
      'Drop-zone heading while files are dragged over the bulk asset importer.',
      translationKey('Heading.BulkUpload.DropFilesHere', TranslationNamespace.Creations),
    ),
    fileTypeLabels,
    errorLabels,
    fileMetadata: (fileType: string, extension: string, bytes: number) => {
      let fileSize: string;
      let unit: string;
      if (bytes < BYTES_PER_KILOBYTE) {
        fileSize = new Intl.NumberFormat().format(bytes);
        unit = fileSizeUnits.bytes;
      } else if (bytes < BYTES_PER_MEGABYTE) {
        fileSize = new Intl.NumberFormat().format(Math.round(bytes / BYTES_PER_KILOBYTE));
        unit = fileSizeUnits.kilobytes;
      } else {
        fileSize = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
          bytes / BYTES_PER_MEGABYTE,
        );
        unit = fileSizeUnits.megabytes;
      }
      return tPendingTranslation(
        '{fileType} • {extension} • {fileSize} {unit}',
        'File metadata in the bulk upload queue; values identify its type, extension, localized size, and size unit.',
        translationKey('Label.BulkUpload.FileMetadata', TranslationNamespace.Creations),
        { fileType, extension, fileSize, unit },
      );
    },
    filterByFileType: tPendingTranslation(
      'Filter by file type',
      'Accessible label for the file type filter.',
      translationKey('Label.BulkUpload.FilterByFileType', TranslationNamespace.Creations),
    ),
    importAssetCount: (count: number) =>
      count === 1
        ? tPendingTranslation(
            'Upload 1 asset',
            'Button that starts uploading one enabled asset.',
            translationKey('Action.BulkUpload.UploadOneAsset', TranslationNamespace.Creations),
          )
        : tPendingTranslation(
            'Upload {count} assets',
            'Button that starts uploading multiple enabled assets.',
            translationKey(
              'Action.BulkUpload.UploadMultipleAssets',
              TranslationNamespace.Creations,
            ),
            { count: String(count) },
          ),
    importAssets: tPendingTranslation(
      'Upload assets',
      'Heading for the bulk asset uploader.',
      translationKey('Heading.BulkUpload.UploadAssets', TranslationNamespace.Creations),
    ),
    uploadingTo: (scope: string) =>
      tPendingTranslation(
        'Uploading to {scope}',
        'Subtitle under the bulk upload heading; {scope} is the current user or group name.',
        translationKey('Label.BulkUpload.UploadingTo', TranslationNamespace.Creations),
        { scope },
      ),
    importFailedAll: (count: number) =>
      tPendingTranslation(
        'Upload failed for all {count} files',
        'Error heading when every file in a bulk upload fails.',
        translationKey('Heading.BulkUpload.AllUploadsFailed', TranslationNamespace.Creations),
        { count: String(count) },
      ),
    importPartial: (completed: number, failed: number) =>
      tPendingTranslation(
        '{completed} uploaded, {failed} failed',
        'Warning heading when only some files in a bulk upload succeed.',
        translationKey('Heading.BulkUpload.PartialUploadSuccess', TranslationNamespace.Creations),
        { completed: String(completed), failed: String(failed) },
      ),
    importPartialInsufficientRobux: (completed: number, skipped: number) =>
      tPendingTranslation(
        '{completed} uploaded, {skipped} not uploaded due to insufficient Robux',
        'Warning heading when some files uploaded and others were skipped because the creator could not afford upload fees.',
        translationKey(
          'Heading.BulkUpload.PartialUploadInsufficient',
          TranslationNamespace.Creations,
        ),
        { completed: String(completed), skipped: String(skipped) },
      ),
    importPartialFailedAndSkipped: (completed: number, failed: number, skipped: number) =>
      tPendingTranslation(
        '{completed} uploaded, {failed} failed, {skipped} not uploaded due to insufficient Robux',
        'Warning heading when a bulk upload has successes, failures, and files skipped for insufficient Robux.',
        translationKey(
          'Heading.BulkUpload.PartialUploadFailedSkipped',
          TranslationNamespace.Creations,
        ),
        { completed: String(completed), failed: String(failed), skipped: String(skipped) },
      ),
    importProgress: tPendingTranslation(
      'Upload progress',
      'Accessible label for overall bulk asset upload progress.',
      translationKey('Label.BulkUpload.UploadProgress', TranslationNamespace.Creations),
    ),
    refreshCanceledUploads: tPendingTranslation(
      "Upload canceled. You won't be charged for incomplete video uploads.",
      'Confirmation after interrupted video uploads are canceled following a page refresh.',
      translationKey(
        'Message.BulkUpload.UploadCanceledAfterRefresh',
        TranslationNamespace.Creations,
      ),
    ),
    importedCount: (count: number) =>
      count === 1
        ? tPendingTranslation(
            '1 file uploaded successfully',
            'Footer count when one file finished uploading successfully.',
            translationKey(
              'Label.BulkUpload.OneFileUploadedSuccess',
              TranslationNamespace.Creations,
            ),
          )
        : tPendingTranslation(
            '{count} files uploaded successfully',
            'Footer count when multiple files finished uploading successfully.',
            translationKey('Label.BulkUpload.FilesUploadedSuccess', TranslationNamespace.Creations),
            { count: String(count) },
          ),
    insufficientRobux: tPendingTranslation(
      'Insufficient Robux',
      'Message shown when the creator cannot afford the asset upload fees.',
      translationKey('Label.BulkUpload.InsufficientRobux', TranslationNamespace.Creations),
    ),
    unableToVerifyUploadCosts: tPendingTranslation(
      'Unable to verify upload costs.',
      'Message shown when bulk asset upload fees cannot be loaded.',
      translationKey('Message.BulkUpload.UnableToVerifyCosts', TranslationNamespace.Creations),
    ),
    unableToVerifyRobuxBalance: tPendingTranslation(
      'Unable to verify Robux balance. The upload may fail if there are insufficient funds.',
      'Warning shown when the creator balance cannot be read before a paid bulk asset upload.',
      translationKey('Message.BulkUpload.UnableToVerifyBalance', TranslationNamespace.Creations),
    ),
    failedCount: (count: number) =>
      tPendingTranslation(
        '{count} failed',
        'Number of files that failed to import.',
        translationKey('Label.BulkUpload.FailedCount', TranslationNamespace.Creations),
        { count: String(count) },
      ),
    importing: tPendingTranslation(
      'Uploading...',
      'Disabled button label while assets are uploading.',
      translationKey('Action.BulkUpload.Uploading', TranslationNamespace.Creations),
    ),
    stopImport: tPendingTranslation(
      'Stop upload',
      'Button that stops an in-progress bulk asset upload without clearing the queue.',
      translationKey('Action.BulkUpload.StopUpload', TranslationNamespace.Creations),
    ),
    stoppingImport: tPendingTranslation(
      'Stopping',
      'Button status shown while an in-progress bulk asset import is being stopped.',
      translationKey('Action.BulkUpload.StoppingImport', TranslationNamespace.Creations),
    ),
    importingCount: (count: number) =>
      tPendingTranslation(
        '{count} uploading...',
        'Number of files currently uploading.',
        translationKey('Label.BulkUpload.UploadingCount', TranslationNamespace.Creations),
        { count: String(count) },
      ),
    invalidCount: (count: number) =>
      tPendingTranslation(
        '{count} invalid',
        'Number of invalid files in the bulk asset upload queue, including unaffordable uploads.',
        translationKey('Label.BulkUpload.InvalidCount', TranslationNamespace.Creations),
        { count: String(count) },
      ),
    invalidFileTypeIssue: (count: number) =>
      count === 1
        ? tPendingTranslation(
            '1 invalid file type',
            'Tooltip line when one queued file has an unsupported type.',
            translationKey(
              'Label.BulkUpload.Issue.OneInvalidFileType',
              TranslationNamespace.Creations,
            ),
          )
        : tPendingTranslation(
            '{count} invalid file types',
            'Tooltip line when multiple queued files have an unsupported type.',
            translationKey(
              'Label.BulkUpload.Issue.InvalidFileTypes',
              TranslationNamespace.Creations,
            ),
            { count: String(count) },
          ),
    fileTooLargeIssue: (count: number) =>
      count === 1
        ? tPendingTranslation(
            '1 file too large',
            'Tooltip line when one queued file exceeds the size limit.',
            translationKey(
              'Label.BulkUpload.Issue.OneFileTooLarge',
              TranslationNamespace.Creations,
            ),
          )
        : tPendingTranslation(
            '{count} files too large',
            'Tooltip line when multiple queued files exceed the size limit.',
            translationKey('Label.BulkUpload.Issue.FilesTooLarge', TranslationNamespace.Creations),
            { count: String(count) },
          ),
    emptyFileIssue: (count: number) =>
      count === 1
        ? tPendingTranslation(
            '1 empty file',
            'Tooltip line when one queued file has no contents.',
            translationKey('Label.BulkUpload.Issue.OneEmptyFile', TranslationNamespace.Creations),
          )
        : tPendingTranslation(
            '{count} empty files',
            'Tooltip line when multiple queued files have no contents.',
            translationKey('Label.BulkUpload.Issue.EmptyFiles', TranslationNamespace.Creations),
            { count: String(count) },
          ),
    unsupportedFilesSkipped: (count: number) =>
      count === 1
        ? tPendingTranslation(
            '1 unsupported file skipped.',
            'Completion summary when one unsupported file was excluded from a bulk upload.',
            translationKey(
              'Description.BulkUpload.OneUnsupportedFileSkipped',
              TranslationNamespace.Creations,
            ),
          )
        : tPendingTranslation(
            '{count} unsupported files skipped.',
            'Completion summary when multiple unsupported files were excluded from a bulk upload.',
            translationKey(
              'Description.BulkUpload.MultipleUnsupportedFilesSkipped',
              TranslationNamespace.Creations,
            ),
            { count: String(count) },
          ),
    maxBatchSize: (count: number) =>
      tPendingTranslation(
        'Up to {count} files per batch',
        'Maximum number of files allowed in one bulk upload batch.',
        translationKey('Label.BulkUpload.MaxBatchSize', TranslationNamespace.Creations),
        { count: String(count) },
      ),
    batchLimitExceeded: (count: number) =>
      tPendingTranslation(
        'Some files were not added. Up to {count} files can be added per batch.',
        'Warning shown after files are skipped because the bulk upload queue reached its limit.',
        translationKey('Message.BulkUpload.BatchLimitExceeded', TranslationNamespace.Creations),
        { count: String(count) },
      ),
    readyCount: (count: number) =>
      count === 1
        ? tPendingTranslation(
            '1 file ready',
            'Footer count when one file is ready to import.',
            translationKey('Label.BulkUpload.OneFileReady', TranslationNamespace.Creations),
          )
        : tPendingTranslation(
            '{count} files ready',
            'Footer count of files ready to import.',
            translationKey('Label.BulkUpload.MultipleFilesReady', TranslationNamespace.Creations),
            { count: String(count) },
          ),
    removeFromQueue: tPendingTranslation(
      'Remove from queue',
      'Accessible label for removing one file from the upload queue.',
      translationKey('Action.BulkUpload.RemoveFromQueue', TranslationNamespace.Creations),
    ),
    retryAll: tPendingTranslation(
      'Retry all',
      'Button that retries every failed file upload.',
      translationKey('Action.BulkUpload.RetryAll', TranslationNamespace.Creations),
    ),
    retryFailed: tPendingTranslation(
      'Retry failed',
      'Button that retries failed file uploads.',
      translationKey('Action.BulkUpload.RetryFailed', TranslationNamespace.Creations),
    ),
    retryCostCheck: tPendingTranslation(
      'Try again',
      'Button that retries loading bulk asset upload fees and the creator Robux balance.',
      translationKey('Action.BulkUpload.RetryCostCheck', TranslationNamespace.Creations),
    ),
    robux: tPendingTranslation(
      'Robux',
      'Accessible label for the Robux currency icon.',
      translationKey('Label.Robux', TranslationNamespace.Creations),
    ),
    search: tPendingTranslation(
      'Search',
      'Placeholder for searching files in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.Search', TranslationNamespace.Creations),
    ),
    searchFiles: tPendingTranslation(
      'Search files',
      'Accessible label for searching files in the bulk asset upload queue.',
      translationKey('Label.BulkUpload.SearchFiles', TranslationNamespace.Creations),
    ),
    statusLabels,
    supportedFilesDescription: tPendingTranslation(
      'Drag and drop files or folders here, or browse your device.',
      'Instructions shown in the empty bulk asset upload drop zone.',
      translationKey('Description.BulkUpload.DropZone', TranslationNamespace.Creations),
    ),
    supportedAssetTypes: tPendingTranslation(
      'Supported asset types:',
      'Heading above the supported file formats in the bulk asset upload drop zone.',
      translationKey('Heading.BulkUpload.SupportedAssetTypes', TranslationNamespace.Creations),
    ),
    supportedAssetType: (label: string, extensions: string) =>
      tPendingTranslation(
        '{label} ({extensions})',
        'One supported asset type and its file extensions; {label} is the asset type name.',
        translationKey('Label.BulkUpload.SupportedAssetType', TranslationNamespace.Creations),
        { label, extensions },
      ),
    decalsAssetType: tPendingTranslation(
      'Decals',
      'Asset type name for images uploaded as decals in the bulk asset upload drop zone.',
      translationKey('Label.BulkUpload.AssetType.Decals', TranslationNamespace.Creations),
    ),
    modelsAndPluginsInStudio: (
      bold: (chunks: ReactNode) => ReactNode,
      studioLink: (chunks: ReactNode) => ReactNode,
    ) =>
      tPendingHtmlTranslation(
        '{modelsStart}Models{modelsEnd} and {pluginsStart}Plugins{pluginsEnd} can be imported in {linkStart}Studio{linkEnd}.',
        'Note in the bulk importer that models and plugins are imported in Studio; Studio is a link that launches Studio.',
        translationKey(
          'Description.BulkUpload.ModelsAndPluginsInStudio',
          TranslationNamespace.Creations,
        ),
        [
          {
            opening: 'modelsStart',
            closing: 'modelsEnd',
            content: bold,
          },
          {
            opening: 'pluginsStart',
            closing: 'pluginsEnd',
            content: bold,
          },
          {
            opening: 'linkStart',
            closing: 'linkEnd',
            content: studioLink,
          },
        ],
      ),
    uploadAssetPage: (link: (chunks: ReactNode) => ReactNode) =>
      tPendingHtmlTranslation(
        'Upload individual assets on the {linkStart}Create asset page{linkEnd}.',
        'Link to the single-asset upload page from the bulk importer empty state.',
        translationKey('Description.BulkUpload.UploadAssetPage', TranslationNamespace.Creations),
        [
          {
            opening: 'linkStart',
            closing: 'linkEnd',
            content: link,
          },
        ],
      ),
    uploadCompleteProgress: (completed: number, total: number) =>
      tPendingTranslation(
        '{completed} / {total} uploaded',
        'Completed and total file counts while a bulk upload is running.',
        translationKey('Label.BulkUpload.UploadProgressCount', TranslationNamespace.Creations),
        { completed: String(completed), total: String(total) },
      ),
    uploadFeeBreakdown: (videoCount: number) => {
      if (videoCount === 1) {
        return tPendingTranslation(
          '1 video file requires an upload fee.',
          'Video file count shown in the upload fee confirmation when one video is selected.',
          translationKey(
            'Description.BulkUpload.FeeBreakdown.OneVideo',
            TranslationNamespace.Creations,
          ),
        );
      }
      return tPendingTranslation(
        '{videoCount} video files require upload fees.',
        'Video file count shown in the upload fee confirmation when multiple videos are selected.',
        translationKey(
          'Description.BulkUpload.FeeBreakdown.MultipleVideos',
          TranslationNamespace.Creations,
        ),
        { videoCount: String(videoCount) },
      );
    },
    queuedUploadFee: (cost: string, icon: ReactNode) =>
      tPendingHtmlTranslation(
        '{icon} {cost} upload fee',
        'Footer line showing the queued Robux upload fee; {icon} is the Robux icon and {cost} is the formatted amount.',
        translationKey('Label.BulkUpload.QueuedUploadFee', TranslationNamespace.Creations),
        null,
        { cost, icon },
      ),
    fileUploadProgress: tPendingTranslation(
      'File upload progress',
      'Accessible label for one file upload progress bar.',
      translationKey('Label.BulkUpload.FileProgress', TranslationNamespace.Creations),
    ),
  };
};

export default function useImportQueueTranslations() {
  const translationFunctions = useTranslationWrapper(useTranslation());
  return useMemo(() => buildImportQueueTranslations(translationFunctions), [translationFunctions]);
}

export type ImportQueueTranslations = ReturnType<typeof useImportQueueTranslations>;
