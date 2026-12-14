import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { AssetType } from '@rbx/client-assets-upload-api/v1';
import type { Asset as AssetUploadRequest, Creator } from '@rbx/client-assets-upload-api/v1';
import { V1ItemsUploadFeeGetAssetTypeEnum } from '@rbx/client-itemconfiguration/v1';
import { maxFileSizeMB } from '@modules/asset-creation/constants/AssetTypeConstants';
import { useAuthentication } from '@modules/authentication/providers';
import assetsUploadApiClient from '@modules/clients/assetsupload';
import { pollForCompletedOperation } from '@modules/clients/assetsUploadPolling';
import economyClient from '@modules/clients/economy';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import Asset from '@modules/miscellaneous/common/enums/Asset';
import useTextDocumentGate from '../../home/hooks/useTextDocumentGate';
import {
  clearPersistedImportQueue,
  createRestoredImportFile,
  findPersistedImportFile,
  loadPersistedImportQueue,
  persistImportQueue,
  type ImportQueuePersistenceOwner,
} from './importQueuePersistence';

// --- File type definitions ---

export type OwnerType = 'users' | 'groups';

export interface InventoryScope {
  ownerType: OwnerType;
  ownerId: number;
  ownerName: string;
  groupId?: number;
}

export type ImportableFileType = 'image' | 'audio' | 'video' | 'text' | 'unknown';

export type SupportedImportableFileType = Exclude<ImportableFileType, 'unknown'>;

export type OpenImporterOptions = {
  /** Called once after each upload finishes, to refresh the caller's list. */
  onImportComplete?: () => void;
  /**
   * Called with each new asset's ID once its upload finishes processing.
   * Each file keeps the callback of the opener that added it, even after a reopen.
   * Uploads restored from a previous page load have no callback, so they report to nobody.
   */
  onAssetUploaded?: (assetId: number) => void;
  /** Narrows the file types the importer accepts. All supported types when omitted. */
  allowedFileTypes?: readonly SupportedImportableFileType[];
};

/** The opener that was current when files were picked, so async discovery can't tag them to a later opener. */
export type ImportOpener = { onAssetUploaded: ((assetId: number) => void) | null };

export type ImportFileError =
  | 'missing_creator_scope'
  | 'unsupported_asset_type'
  | 'missing_asset_id'
  | 'unsupported_file_type'
  | 'file_too_large'
  | 'empty_file'
  | 'upload_failed';

export interface ImportFileErrorParameters {
  extension?: string;
  fileSizeMB?: number;
  maxFileSizeMB?: number;
}

export type ImportFileStatus =
  | 'queued'
  | 'invalid'
  | 'invalid_file_type'
  | 'ready'
  | 'importing'
  | 'processing'
  | 'uploaded'
  | 'moderation_pending'
  | 'approved'
  | 'failed';

export type ImportBatchStatus =
  | 'empty'
  | 'has_invalid'
  | 'ready'
  | 'importing'
  | 'complete_success'
  | 'complete_partial'
  | 'complete_failed';

export interface ImportFile {
  id: string;
  file: File;
  fileName: string;
  displayName: string;
  fileSize: number;
  fileType: ImportableFileType;
  extension: string;
  status: ImportFileStatus;
  errorType?: ImportFileError;
  errorParameters?: ImportFileErrorParameters;
  progress?: number;
  targetCreator?: InventoryScope;
  settings?: ImportFileSettings;
  assetId?: number;
  operationId?: string;
  multipartAbortable?: boolean;
  processingStartedAt?: number;
  pendingDescription?: string;
  restoredFromPersistence?: boolean;
}

export interface ImportFileSettings {
  costConfirmed?: boolean;
}

export interface ImportValidationResult {
  valid: boolean;
  errorType?: ImportFileError;
  errorParameters?: ImportFileErrorParameters;
}

export interface UploadFeeInfo {
  price: number;
  isAvailable: boolean;
  canAfford: boolean | null;
}

export interface LastImportStats {
  completed: number;
  failed: number;
  skippedUnaffordable: number;
}

export interface ImportProgress {
  completed: number;
  total: number;
}

export type ImportAnalyticsAction =
  | 'cancel_cost_confirmation'
  | 'cancel_import'
  | 'close'
  | 'confirm_cost'
  | 'files_added'
  | 'filter'
  | 'open'
  | 'purchase_robux'
  | 'retry_cost_check'
  | 'retry_failed'
  | 'search'
  | 'start_import';

export type ImportFileAddSource = 'browse_files' | 'browse_folder' | 'drag_drop';

// `success` means the upload API accepted the batch — not that processing or moderation finished.
export type ImportAnalyticsBatchResult = 'canceled' | 'failed' | 'partial_failure' | 'success';

export type ImportAnalyticsError =
  | ImportFileError
  | 'balance_check_failed'
  | 'batch_limit_exceeded'
  | 'fee_check_failed'
  | 'insufficient_funds'
  | 'processing_failed'
  | 'upload_callback_failed';

type ImportAnalyticsParameter = boolean | number | string | undefined;
type ImportAnalyticsParameters = Record<string, ImportAnalyticsParameter>;

export interface ImportAnalytics {
  logAction: (action: ImportAnalyticsAction, parameters?: ImportAnalyticsParameters) => void;
  logBatchResult: (
    result: ImportAnalyticsBatchResult,
    parameters: ImportAnalyticsParameters,
  ) => void;
  logError: (error: ImportAnalyticsError, parameters?: ImportAnalyticsParameters) => void;
}

// --- Constants ---

export const SUPPORTED_EXTENSIONS: Record<ImportableFileType, string[]> = {
  image: ['.png', '.jpg', '.jpeg', '.tga', '.bmp'],
  audio: ['.ogg', '.mp3', '.flac', '.wav'],
  video: ['.mp4', '.mov'],
  text: ['.md', '.txt'],
  unknown: [],
};

const UNGATED_IMPORT_FILE_TYPES: readonly SupportedImportableFileType[] = [
  'image',
  'audio',
  'video',
];

const ALL_IMPORT_FILE_TYPES: readonly SupportedImportableFileType[] = [
  ...UNGATED_IMPORT_FILE_TYPES,
  'text',
];

// Text is gated on `isTextDocumentEnabled`, like the development items tab, so the uploader never
// accepts a type the creator cannot then browse. An unresolved gate (`undefined`) reads as off.
const getSupportedImportFileTypes = (
  isTextDocumentEnabled: boolean | undefined,
): readonly SupportedImportableFileType[] =>
  isTextDocumentEnabled === true ? ALL_IMPORT_FILE_TYPES : UNGATED_IMPORT_FILE_TYPES;

// Text maps to TextDocument (93), never the unrelated legacy Text type (7).
const FILE_TYPE_TO_ASSET_TYPE: Record<ImportableFileType, AssetType | null> = {
  image: AssetType.Decal,
  audio: AssetType.Audio,
  video: AssetType.Video,
  text: AssetType.TextDocument,
  unknown: null,
};

// Audio uploads carry no Robux fee: audio is absent from purchasableAssetTypes and the
// marketplace upload-fee endpoint rejects it (400 for assetType=3).
const ASSET_TYPE_FOR_FEE: Record<ImportableFileType, string | null> = {
  audio: null,
  video: 'Video',
  image: null,
  text: null,
  unknown: null,
};

const MAX_BATCH_SIZE = 50;
// Assets Upload API display names accept at most 50 characters.
const MAX_ASSET_NAME_LENGTH = 50;
// Content platform multipart uploads use 5 MB chunks.
const MULTIPART_UPLOAD_THRESHOLD_BYTES = 5 * 1024 * 1024;
const VIDEO_UPLOAD_FEE_FALLBACK = 2000;
const PERSIST_QUEUE_DEBOUNCE_MS = 250;
const PROCESSING_POLL_INITIAL_DELAY_MS = 1000;
const PROCESSING_POLL_MAX_DELAY_MS = 30_000;
const PROCESSING_POLL_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const IMPORT_FILE_OWNERSHIP_LOCK_PREFIX = 'creator-hub.bulk-import.ownership';

export const IMPORT_LIMITS = {
  maxBatchSize: MAX_BATCH_SIZE,
};

// --- Utilities ---

function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

function classifyFileType(
  extension: string,
  supportedFileTypes: readonly SupportedImportableFileType[],
): ImportableFileType {
  for (const type of supportedFileTypes) {
    if (SUPPORTED_EXTENSIONS[type].includes(extension)) {
      return type;
    }
  }
  return 'unknown';
}

function getMaxFileSizeMB(fileType: SupportedImportableFileType): number {
  switch (fileType) {
    case 'image':
      return maxFileSizeMB(Asset.Decal);
    case 'audio':
      return maxFileSizeMB(Asset.Audio);
    case 'video':
      return maxFileSizeMB(Asset.Video);
    case 'text':
      return maxFileSizeMB(Asset.TextDocument);
  }
  return 0;
}

function validateFile(
  file: File,
  extension: string,
  fileType: ImportableFileType,
): ImportValidationResult {
  if (fileType === 'unknown') {
    return {
      valid: false,
      errorType: 'unsupported_file_type',
      errorParameters: { extension: extension === '' ? '—' : extension },
    };
  }
  const sizeMB = file.size / (1024 * 1024);
  const fileSizeLimitMB = getMaxFileSizeMB(fileType);
  if (sizeMB > fileSizeLimitMB) {
    return {
      valid: false,
      errorType: 'file_too_large',
      errorParameters: { fileSizeMB: sizeMB, maxFileSizeMB: fileSizeLimitMB },
    };
  }
  if (file.size === 0) {
    return { valid: false, errorType: 'empty_file' };
  }
  return { valid: true };
}

let nextFileId = 1;
function generateFileId(): string {
  return `import-file-${nextFileId++}-${Date.now()}`;
}

function getDisplayNameFromFile(fileName: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  const name = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
  return name.slice(0, MAX_ASSET_NAME_LENGTH);
}

function isInvalidQueueStatus(status: ImportFileStatus): boolean {
  return status === 'invalid' || status === 'invalid_file_type';
}

function getCreatorType(scope: InventoryScope | null | undefined): 'group' | 'user' {
  return scope?.ownerType === 'groups' ? 'group' : 'user';
}

function countAddedFileTypes(
  files: File[],
  supportedFileTypes: readonly SupportedImportableFileType[],
) {
  let image_count = 0;
  let audio_count = 0;
  let video_count = 0;
  let text_count = 0;
  for (const file of files) {
    const fileType = classifyFileType(getFileExtension(file.name), supportedFileTypes);
    if (fileType === 'image') {
      image_count += 1;
    } else if (fileType === 'audio') {
      audio_count += 1;
    } else if (fileType === 'video') {
      video_count += 1;
    } else if (fileType === 'text') {
      text_count += 1;
    }
  }
  return { audio_count, image_count, text_count, video_count };
}

function filterImportFiles(
  files: ImportFile[],
  typeFilter: ImportableFileType | 'all',
  searchFilter: string,
): ImportFile[] {
  let result = files;
  if (typeFilter !== 'all') {
    result = result.filter((file) => file.fileType === typeFilter);
  }
  if (searchFilter.trim()) {
    const query = searchFilter.toLowerCase();
    result = result.filter((file) => file.displayName.toLowerCase().includes(query));
  }
  return [...result].sort(
    (left, right) =>
      Number(isInvalidQueueStatus(left.status)) - Number(isInvalidQueueStatus(right.status)),
  );
}

function isAlreadyImported(status: ImportFileStatus): boolean {
  return (
    status === 'processing' ||
    status === 'uploaded' ||
    status === 'moderation_pending' ||
    status === 'approved'
  );
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function getImportFileOwnershipLockName(
  userId: number,
  owner: ImportQueuePersistenceOwner | undefined,
  fileId: string,
): string {
  const ownerType = owner?.ownerType ?? 'users';
  const ownerId = owner?.ownerId ?? userId;
  return `${IMPORT_FILE_OWNERSHIP_LOCK_PREFIX}.${userId}.${ownerType}.${ownerId}.${fileId}`;
}

async function withImportFileOwnership<T>(
  userId: number,
  owner: ImportQueuePersistenceOwner | undefined,
  fileId: string,
  task: () => Promise<T>,
): Promise<T> {
  if (typeof navigator === 'undefined' || navigator.locks == null) {
    return task();
  }
  let taskStarted = false;
  try {
    return await navigator.locks.request(
      getImportFileOwnershipLockName(userId, owner, fileId),
      () => {
        taskStarted = true;
        return task();
      },
    );
  } catch (error) {
    if (!taskStarted) {
      return task();
    }
    throw error;
  }
}

function waitForProcessingPoll(signal: AbortSignal, delayMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      return;
    }
    const onAbort = () => {
      window.clearTimeout(timeoutId);
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    };
    const timeoutId = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function requeueImportingFile(file: ImportFile): ImportFile {
  if (file.status !== 'importing') {
    return file;
  }
  return {
    ...file,
    status: 'ready',
    errorType: undefined,
    errorParameters: undefined,
    progress: undefined,
  };
}

function isUnpaidFeeFile(file: ImportFile): boolean {
  return (
    isImportCandidate(file) && file.operationId == null && ASSET_TYPE_FOR_FEE[file.fileType] != null
  );
}

function getFileUploadFee(file: ImportFile, uploadFees: Record<string, UploadFeeInfo>): number {
  const feeKey = ASSET_TYPE_FOR_FEE[file.fileType];
  if (!feeKey) {
    return 0;
  }
  const fee = uploadFees[feeKey];
  if (fee) {
    return fee.price;
  }
  if (file.fileType === 'video') {
    return VIDEO_UPLOAD_FEE_FALLBACK;
  }
  return 0;
}

function hasConsumedUploadFee(file: ImportFile): boolean {
  if (ASSET_TYPE_FOR_FEE[file.fileType] == null) {
    return false;
  }
  if (file.operationId != null) {
    return true;
  }
  return file.status === 'importing' || isAlreadyImported(file.status);
}

function getConsumedUploadFeeTotal(
  files: ImportFile[],
  uploadFees: Record<string, UploadFeeInfo>,
): number {
  return files.reduce((sum, file) => {
    if (!hasConsumedUploadFee(file)) {
      return sum;
    }
    return sum + getFileUploadFee(file, uploadFees);
  }, 0);
}

function sumUploadFees(files: ImportFile[], uploadFees: Record<string, UploadFeeInfo>): number {
  return files.reduce((sum, file) => sum + getFileUploadFee(file, uploadFees), 0);
}

type UploadChargeSession = {
  operationId: string;
  canAbortMultipart: boolean;
  abortPromise?: Promise<boolean>;
};

function settleCanceledImportFile(
  file: ImportFile,
  session: UploadChargeSession | undefined,
  abortSucceeded: boolean,
): ImportFile {
  if (file.status !== 'importing') {
    return file;
  }

  const operationId = session?.operationId ?? file.operationId;
  const canAbortMultipart = session?.canAbortMultipart ?? file.multipartAbortable === true;

  if (operationId == null) {
    return requeueImportingFile(file);
  }

  if (canAbortMultipart) {
    if (abortSucceeded) {
      return {
        ...file,
        status: 'ready',
        operationId: undefined,
        multipartAbortable: undefined,
        processingStartedAt: undefined,
        errorType: undefined,
        errorParameters: undefined,
        progress: undefined,
      };
    }
    return {
      ...file,
      status: 'failed',
      operationId,
      multipartAbortable: true,
      errorType: 'upload_failed',
      progress: undefined,
    };
  }

  return {
    ...file,
    status: 'processing',
    operationId,
    multipartAbortable: false,
    processingStartedAt: Date.now(),
    errorType: undefined,
    errorParameters: undefined,
    progress: 100,
  };
}

function isRetryableFailedImportFile(file: ImportFile): boolean {
  if (file.status !== 'failed') {
    return false;
  }
  const hasFileBytes = file.file.size > 0;
  const hasPollableOperation = file.operationId != null && file.multipartAbortable !== true;
  return hasFileBytes || hasPollableOperation;
}

function isImportCandidate(file: ImportFile): boolean {
  return file.status === 'ready' || isRetryableFailedImportFile(file);
}

function isReadyImportFile(file: ImportFile, unaffordableFileIds: Set<string>): boolean {
  return file.status === 'ready' && !unaffordableFileIds.has(file.id);
}

function getUnaffordableFileIds(
  files: ImportFile[],
  uploadFees: Record<string, UploadFeeInfo>,
  availableRobux: number | null,
  consumedFeeTotalAtBalanceSnapshot = 0,
): Set<string> {
  const paidFiles = files.filter((file) => file.status === 'ready' && isUnpaidFeeFile(file));
  const feesAvailable = paidFiles.every((file) => {
    const feeKey = ASSET_TYPE_FOR_FEE[file.fileType];
    const fee = feeKey == null ? undefined : uploadFees[feeKey];
    return fee?.isAvailable ?? false;
  });
  const unaffordableFileIds = new Set<string>();
  if (!feesAvailable) {
    return unaffordableFileIds;
  }

  const consumedSinceBalanceSnapshot = Math.max(
    0,
    getConsumedUploadFeeTotal(files, uploadFees) - consumedFeeTotalAtBalanceSnapshot,
  );
  let remainingRobux =
    availableRobux == null ? null : Math.max(0, availableRobux - consumedSinceBalanceSnapshot);
  for (const file of paidFiles) {
    const feeKey = ASSET_TYPE_FOR_FEE[file.fileType];
    const fee = feeKey == null ? undefined : uploadFees[feeKey];
    if (fee == null) {
      continue;
    }
    if (fee.canAfford === false) {
      unaffordableFileIds.add(file.id);
    } else if (remainingRobux != null) {
      if (fee.price > remainingRobux) {
        unaffordableFileIds.add(file.id);
      } else {
        remainingRobux -= fee.price;
      }
    }
  }
  return unaffordableFileIds;
}

function isIgnoredOperatingSystemFile(fileName: string): boolean {
  const normalizedName = fileName.toLowerCase();
  return (
    normalizedName === '.ds_store' ||
    normalizedName === 'thumbs.db' ||
    normalizedName === 'desktop.ini' ||
    normalizedName.startsWith('._')
  );
}

// Recursively read all files from a dropped directory using File System Access API
async function readDirectoryEntries(
  entry: FileSystemDirectoryEntry,
  maxFiles: number,
): Promise<File[]> {
  const files: File[] = [];
  const reader = entry.createReader();

  const readBatch = (): Promise<FileSystemEntry[]> =>
    new Promise((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });

  let batch = await readBatch();
  while (batch.length > 0 && files.length < maxFiles) {
    for (const child of batch) {
      if (files.length >= maxFiles) {
        break;
      }
      if (isFileSystemFileEntry(child)) {
        const file = await new Promise<File>((resolve, reject) => {
          child.file(resolve, reject);
        });
        files.push(file);
      } else if (isFileSystemDirectoryEntry(child)) {
        const subFiles = await readDirectoryEntries(child, maxFiles - files.length);
        files.push(...subFiles);
      }
    }
    if (files.length < maxFiles) {
      batch = await readBatch();
    }
  }
  return files;
}

function isFileSystemFileEntry(entry: FileSystemEntry): entry is FileSystemFileEntry {
  return entry.isFile;
}

function isFileSystemDirectoryEntry(entry: FileSystemEntry): entry is FileSystemDirectoryEntry {
  return entry.isDirectory;
}

type FileSystemAccessFileHandle = {
  kind: 'file';
  getFile: () => Promise<File>;
};

type FileSystemAccessDirectoryHandle = {
  kind: 'directory';
  values: () => AsyncIterable<FileSystemAccessFileHandle | FileSystemAccessDirectoryHandle>;
};

type DirectoryPickerWindow = Window & {
  showDirectoryPicker: (options?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemAccessDirectoryHandle>;
};

function isDirectoryPickerWindow(currentWindow: Window): currentWindow is DirectoryPickerWindow {
  return typeof Reflect.get(currentWindow, 'showDirectoryPicker') === 'function';
}

function isDirectoryPickerCancellation(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === 'AbortError' || error.name === 'NotAllowedError')
  );
}

async function readDirectoryHandle(
  directory: FileSystemAccessDirectoryHandle,
  maxFiles: number,
): Promise<File[]> {
  const files: File[] = [];
  for await (const entry of directory.values()) {
    if (files.length >= maxFiles) {
      break;
    }
    if (entry.kind === 'file') {
      files.push(await entry.getFile());
      continue;
    }
    files.push(...(await readDirectoryHandle(entry, maxFiles - files.length)));
  }
  return files;
}

export async function pickDirectoryFiles(maxFiles = MAX_BATCH_SIZE): Promise<File[] | undefined> {
  if (typeof window === 'undefined' || !isDirectoryPickerWindow(window)) {
    return undefined;
  }

  try {
    const directory = await window.showDirectoryPicker({ mode: 'read' });
    return await readDirectoryHandle(directory, maxFiles);
  } catch (error) {
    if (isDirectoryPickerCancellation(error)) {
      return [];
    }
    throw error;
  }
}

export async function resolveDroppedItems(
  dataTransfer: DataTransfer,
  maxFiles = MAX_BATCH_SIZE,
): Promise<File[]> {
  const files: File[] = [];
  const items = Array.from(dataTransfer.items).map((item, index) => ({
    entry: item.webkitGetAsEntry?.() ?? null,
    fallbackFile: item.getAsFile() ?? dataTransfer.files.item(index),
  }));

  for (const { entry, fallbackFile } of items) {
    if (files.length >= maxFiles) {
      break;
    }
    if (entry != null && isFileSystemDirectoryEntry(entry)) {
      const dirFiles = await readDirectoryEntries(entry, maxFiles - files.length);
      files.push(...dirFiles);
    } else if (entry != null && isFileSystemFileEntry(entry)) {
      const file = await new Promise<File>((resolve, reject) => {
        entry.file(resolve, reject);
      });
      files.push(file);
    } else if (fallbackFile != null) {
      files.push(fallbackFile);
    }
  }
  return items.length === 0 ? Array.from(dataTransfer.files).slice(0, maxFiles) : files;
}

// --- Hook ---

export function useImportStore(
  persistenceOwner?: ImportQueuePersistenceOwner,
  analytics?: ImportAnalytics,
) {
  const { user } = useAuthentication();
  const authenticatedUserId = user?.id ?? 0;
  const queuePersistenceOwner = persistenceOwner;
  const isTextDocumentEnabled = useTextDocumentGate();
  // Set by the opener to narrow the accepted types (e.g. IP inventory takes audio only); null accepts all.
  const [allowedFileTypes, setAllowedFileTypes] = useState<
    readonly SupportedImportableFileType[] | null
  >(null);
  const supportedFileTypes = useMemo(() => {
    const gatedFileTypes = getSupportedImportFileTypes(isTextDocumentEnabled);
    if (!allowedFileTypes) {
      return gatedFileTypes;
    }
    return gatedFileTypes.filter((fileType) => allowedFileTypes.includes(fileType));
  }, [allowedFileTypes, isTextDocumentEnabled]);

  const [isOpen, setIsOpen] = useState(false);
  const [files, setFiles] = useState<ImportFile[]>(() =>
    loadPersistedImportQueue(authenticatedUserId, queuePersistenceOwner),
  );
  const [searchFilter, setSearchFilter] = useState('');
  const [typeFilter, setTypeFilterState] = useState<ImportableFileType | 'all'>('all');
  const [defaultCreator, setDefaultCreator] = useState<InventoryScope | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [importInProgress, setImportInProgress] = useState(false);
  const [stoppingImport, setStoppingImport] = useState(false);
  const [uploadFees, setUploadFees] = useState<Record<string, UploadFeeInfo>>({});
  const [feePricesLoading, setFeePricesLoading] = useState(false);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [availableRobux, setAvailableRobux] = useState<number | null>(null);
  const [consumedFeeTotalAtBalanceSnapshot, setConsumedFeeTotalAtBalanceSnapshot] = useState(0);
  const [lastImportStats, setLastImportStats] = useState<LastImportStats | null>(null);
  const [importProgress, setImportProgress] = useState<ImportProgress>({ completed: 0, total: 0 });
  const [statusAlertDismissed, setStatusAlertDismissed] = useState(false);
  const [refreshCanceledUploadCount, setRefreshCanceledUploadCount] = useState(0);
  const [hydratedUserId, setHydratedUserId] = useState(authenticatedUserId);

  // Refs to avoid stale closures in async startImport
  const authenticatedUserIdRef = useRef(authenticatedUserId);
  const defaultCreatorRef = useRef(defaultCreator);
  const filesRef = useRef(files);
  const onImportCompleteRef = useRef<(() => void) | null>(null);
  const onAssetUploadedRef = useRef<((assetId: number) => void) | null>(null);
  const onAssetUploadedByFileIdRef = useRef(new Map<string, (assetId: number) => void>());
  const uploadFeesRef = useRef(uploadFees);
  const availableRobuxRef = useRef(availableRobux);
  const consumedFeeTotalAtBalanceSnapshotRef = useRef(consumedFeeTotalAtBalanceSnapshot);
  const importAbortControllerRef = useRef<AbortController | null>(null);
  const uploadChargeSessionsRef = useRef(new Map<string, UploadChargeSession>());
  const processingPollControllersRef = useRef(new Map<string, AbortController>());
  const activeBatchFileIdsRef = useRef(new Set<string>());
  const activeBatchQueueStatsRef = useRef({
    invalidCount: 0,
    skippedUnaffordableCount: 0,
  });
  const balanceRequestIdRef = useRef(0);
  const lastLoggedSearchFilterRef = useRef('');
  const insufficientFundsLoggedRef = useRef(false);
  const feesLoading = feePricesLoading || balanceLoading;

  const logInsufficientFunds = useCallback(
    (
      filesToCheck = filesRef.current,
      feesToCheck = uploadFeesRef.current,
      availableRobuxToCheck = availableRobuxRef.current,
      consumedFeeTotalToCheck = consumedFeeTotalAtBalanceSnapshotRef.current,
    ) => {
      const unaffordableCount = getUnaffordableFileIds(
        filesToCheck,
        feesToCheck,
        availableRobuxToCheck,
        consumedFeeTotalToCheck,
      ).size;
      if (unaffordableCount === 0) {
        insufficientFundsLoggedRef.current = false;
        return;
      }
      if (insufficientFundsLoggedRef.current) {
        return;
      }
      insufficientFundsLoggedRef.current = true;
      analytics?.logError('insufficient_funds', {
        creator_type: getCreatorType(defaultCreatorRef.current),
        file_count: unaffordableCount,
      });
    },
    [analytics],
  );

  const resetInsufficientFundsIfAffordable = useCallback((filesToCheck: ImportFile[]) => {
    if (
      getUnaffordableFileIds(
        filesToCheck,
        uploadFeesRef.current,
        availableRobuxRef.current,
        consumedFeeTotalAtBalanceSnapshotRef.current,
      ).size === 0
    ) {
      insufficientFundsLoggedRef.current = false;
    }
  }, []);

  // A throwing consumer callback must not change the upload's state or skip the other callback.
  const runUploadCallback = useCallback(
    (callbackName: string, callback: () => void) => {
      try {
        callback();
      } catch {
        analytics?.logError('upload_callback_failed', { callback_name: callbackName });
      }
    },
    [analytics],
  );

  const startProcessingPoll = useCallback(
    (fileId: string, operationId: string, processingStartedAt: number) => {
      if (processingPollControllersRef.current.has(operationId)) {
        return;
      }
      const controller = new AbortController();
      processingPollControllersRef.current.set(operationId, controller);

      void (async () => {
        let nextPollDelayMs = PROCESSING_POLL_INITIAL_DELAY_MS;
        let completedAssetId: number | null = null;
        try {
          while (!controller.signal.aborted) {
            const assetId = await pollForCompletedOperation(operationId, 0, controller.signal, {
              returnNullWhenPending: true,
            });
            if (assetId == null) {
              if (Date.now() - processingStartedAt >= PROCESSING_POLL_MAX_AGE_MS) {
                throw new Error('Asset upload operation remained pending beyond the polling limit');
              }
              await waitForProcessingPoll(controller.signal, nextPollDelayMs);
              nextPollDelayMs = Math.min(nextPollDelayMs * 2, PROCESSING_POLL_MAX_DELAY_MS);
              continue;
            }
            uploadChargeSessionsRef.current.delete(fileId);
            setFiles((prev) => {
              const next = prev.map((file) =>
                file.id === fileId && file.operationId === operationId
                  ? {
                      ...file,
                      status: 'uploaded' as const,
                      progress: 100,
                      assetId,
                      multipartAbortable: false,
                      processingStartedAt: undefined,
                      errorType: undefined,
                      errorParameters: undefined,
                    }
                  : file,
              );
              filesRef.current = next;
              persistImportQueue(authenticatedUserIdRef.current, next, queuePersistenceOwner);
              return next;
            });
            completedAssetId = assetId;
            break;
          }
        } catch (error) {
          if (!isAbortError(error)) {
            const failedFile = filesRef.current.find((file) => file.id === fileId);
            analytics?.logError('processing_failed', {
              creator_type: getCreatorType(failedFile?.targetCreator ?? defaultCreatorRef.current),
              file_type: failedFile?.fileType,
            });
            setFiles((prev) => {
              const next = prev.map((file) =>
                file.id === fileId && file.operationId === operationId
                  ? {
                      ...file,
                      status: 'failed' as const,
                      progress: undefined,
                      errorType: 'upload_failed' as const,
                      errorParameters: undefined,
                    }
                  : file,
              );
              filesRef.current = next;
              persistImportQueue(authenticatedUserIdRef.current, next, queuePersistenceOwner);
              return next;
            });
          }
        } finally {
          processingPollControllersRef.current.delete(operationId);
        }
        if (completedAssetId != null) {
          const assetId = completedAssetId;
          const onAssetUploaded = onAssetUploadedByFileIdRef.current.get(fileId);
          onAssetUploadedByFileIdRef.current.delete(fileId);
          if (onAssetUploaded) {
            runUploadCallback('on_asset_uploaded', () => onAssetUploaded(assetId));
          }
          runUploadCallback('on_import_complete', () => onImportCompleteRef.current?.());
        }
      })();
    },
    [analytics, queuePersistenceOwner, runUploadCallback],
  );

  useEffect(() => {
    authenticatedUserIdRef.current = authenticatedUserId;
  }, [authenticatedUserId]);
  useEffect(() => {
    defaultCreatorRef.current = defaultCreator;
  }, [defaultCreator]);
  useEffect(() => {
    filesRef.current = files;
  }, [files]);
  useEffect(() => {
    uploadFeesRef.current = uploadFees;
  }, [uploadFees]);
  useEffect(() => {
    availableRobuxRef.current = availableRobux;
  }, [availableRobux]);
  useEffect(() => {
    consumedFeeTotalAtBalanceSnapshotRef.current = consumedFeeTotalAtBalanceSnapshot;
  }, [consumedFeeTotalAtBalanceSnapshot]);

  const abortedOnRestoreRef = useRef(new Set<string>());

  useEffect(() => {
    if (hydratedUserId === authenticatedUserId) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => {
      if (authenticatedUserId === 0) {
        filesRef.current = [];
        setFiles([]);
        setHydratedUserId(0);
        return;
      }

      const restored = loadPersistedImportQueue(authenticatedUserId, queuePersistenceOwner);
      abortedOnRestoreRef.current.clear();
      filesRef.current = restored;
      setFiles(restored);
      setHydratedUserId(authenticatedUserId);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [authenticatedUserId, hydratedUserId, queuePersistenceOwner]);

  useEffect(() => {
    if (authenticatedUserId === 0 || hydratedUserId !== authenticatedUserId) {
      return;
    }
    for (const file of files) {
      if (
        file.status !== 'failed' ||
        file.multipartAbortable !== true ||
        file.operationId == null ||
        file.restoredFromPersistence !== true ||
        abortedOnRestoreRef.current.has(file.id)
      ) {
        continue;
      }
      const operationId = file.operationId;
      abortedOnRestoreRef.current.add(file.id);
      void withImportFileOwnership(
        authenticatedUserId,
        queuePersistenceOwner,
        file.id,
        async () => {
          const persistedFile = findPersistedImportFile(
            authenticatedUserId,
            file.id,
            queuePersistenceOwner,
          );
          if (
            persistedFile == null ||
            persistedFile.operationId !== operationId ||
            persistedFile.status !== 'importing' ||
            persistedFile.multipartAbortable !== true
          ) {
            uploadChargeSessionsRef.current.delete(file.id);
            setFiles((prev) => {
              const current = prev.find((candidate) => candidate.id === file.id);
              if (
                current?.restoredFromPersistence !== true ||
                current.operationId !== operationId
              ) {
                return prev;
              }
              const next =
                persistedFile == null
                  ? prev.filter((candidate) => candidate.id !== file.id)
                  : prev.map((candidate) =>
                      candidate.id === file.id
                        ? createRestoredImportFile(persistedFile)
                        : candidate,
                    );
              filesRef.current = next;
              return next;
            });
            return;
          }

          uploadChargeSessionsRef.current.set(file.id, {
            operationId,
            canAbortMultipart: true,
          });
          try {
            await assetsUploadApiClient.abortMultipartUpload(operationId);
          } catch {
            return;
          }
          uploadChargeSessionsRef.current.delete(file.id);
          setFiles((prev) => {
            const next = prev.filter((current) => current.id !== file.id);
            filesRef.current = next;
            persistImportQueue(authenticatedUserId, next, queuePersistenceOwner);
            return next;
          });
          setRefreshCanceledUploadCount((count) => count + 1);
        },
      ).catch(() => undefined);
    }
  }, [authenticatedUserId, files, hydratedUserId, queuePersistenceOwner]);

  useEffect(() => {
    const activeProcessingOperationIds = new Set<string>();
    for (const file of files) {
      if (file.status !== 'processing' || file.operationId == null) {
        continue;
      }
      activeProcessingOperationIds.add(file.operationId);
      startProcessingPoll(file.id, file.operationId, file.processingStartedAt ?? Date.now());
    }
    for (const [operationId, controller] of processingPollControllersRef.current) {
      if (!activeProcessingOperationIds.has(operationId)) {
        controller.abort();
        processingPollControllersRef.current.delete(operationId);
      }
    }
  }, [files, startProcessingPoll]);

  useEffect(() => {
    if (authenticatedUserId === 0 || hydratedUserId !== authenticatedUserId) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => {
      persistImportQueue(authenticatedUserId, files, queuePersistenceOwner);
    }, PERSIST_QUEUE_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [authenticatedUserId, files, hydratedUserId, queuePersistenceOwner]);

  useEffect(() => {
    const persistOnHide = () => {
      persistImportQueue(authenticatedUserIdRef.current, filesRef.current, queuePersistenceOwner);
    };
    window.addEventListener('pagehide', persistOnHide);
    return () => {
      window.removeEventListener('pagehide', persistOnHide);
    };
  }, [queuePersistenceOwner]);

  const abortInFlightMultipartPurchases = useCallback(() => {
    for (const session of uploadChargeSessionsRef.current.values()) {
      if (session.canAbortMultipart) {
        void assetsUploadApiClient.abortMultipartUpload(session.operationId);
      }
    }
    uploadChargeSessionsRef.current.clear();
  }, []);

  useEffect(
    () => () => {
      importAbortControllerRef.current?.abort();
      for (const controller of processingPollControllersRef.current.values()) {
        controller.abort();
      }
      processingPollControllersRef.current.clear();
    },
    [],
  );

  // --- Computed state ---

  const filteredFiles = useMemo(() => {
    return filterImportFiles(files, typeFilter, searchFilter);
  }, [files, typeFilter, searchFilter]);

  const commitSearchFilter = useCallback(
    (value = searchFilter) => {
      const normalizedValue = value.trim();
      if (normalizedValue === lastLoggedSearchFilterRef.current) {
        return;
      }
      lastLoggedSearchFilterRef.current = normalizedValue;
      analytics?.logAction('search', {
        creator_type: getCreatorType(defaultCreatorRef.current),
        file_type_filter: typeFilter,
        query_length: normalizedValue.length,
        result_count: filterImportFiles(filesRef.current, typeFilter, value).length,
      });
    },
    [analytics, searchFilter, typeFilter],
  );

  const setTypeFilter = useCallback(
    (value: ImportableFileType | 'all') => {
      if (value === typeFilter) {
        return;
      }
      setTypeFilterState(value);
      analytics?.logAction('filter', {
        creator_type: getCreatorType(defaultCreatorRef.current),
        file_type_filter: value,
        result_count: filterImportFiles(filesRef.current, value, searchFilter).length,
      });
    },
    [analytics, searchFilter, typeFilter],
  );

  const batchStats = useMemo(() => {
    const total = files.length;
    const invalid = files.filter((f) => isInvalidQueueStatus(f.status)).length;
    const importing = files.filter((f) => f.status === 'importing').length;
    const processing = files.filter((f) => f.status === 'processing').length;
    const uploaded = files.filter((f) => f.status === 'uploaded').length;
    const moderationPending = files.filter((f) => f.status === 'moderation_pending').length;
    const approved = files.filter((f) => f.status === 'approved').length;
    const failed = files.filter((f) => f.status === 'failed').length;
    const retryableFailed = files.filter(isRetryableFailedImportFile).length;
    const unaffordableFileIds = getUnaffordableFileIds(
      files,
      uploadFees,
      availableRobux,
      consumedFeeTotalAtBalanceSnapshot,
    );
    const importableFiles = files.filter((file) => isReadyImportFile(file, unaffordableFileIds));
    const ready = importableFiles.length;
    const importable = importableFiles.length;
    const completed = processing + uploaded + moderationPending + approved;
    const paidFiles = importableFiles.filter(isUnpaidFeeFile);
    const queuedFeeFiles = files.filter(isUnpaidFeeFile);
    const chargeableVideo = paidFiles.filter((file) => file.fileType === 'video').length;
    const queuedFeeVideo = queuedFeeFiles.filter((file) => file.fileType === 'video').length;
    const totalCost = sumUploadFees(paidFiles, uploadFees);
    const queuedFeeTotal = sumUploadFees(queuedFeeFiles, uploadFees);
    const invalidFileType = files.filter((file) => file.status === 'invalid_file_type').length;
    const fileTooLarge = files.filter((file) => file.errorType === 'file_too_large').length;
    const emptyFile = files.filter((file) => file.errorType === 'empty_file').length;

    const feesAvailable = paidFiles.every((file) => {
      const feeKey = ASSET_TYPE_FOR_FEE[file.fileType];
      const fee = feeKey == null ? undefined : uploadFees[feeKey];
      return fee?.isAvailable ?? false;
    });
    const feeReportsInsufficientFunds = paidFiles.some((file) => {
      const feeKey = ASSET_TYPE_FOR_FEE[file.fileType];
      return feeKey != null && uploadFees[feeKey]?.canAfford === false;
    });
    const costsUnavailable = paidFiles.length > 0 && !feesAvailable;
    const balanceUnavailable =
      paidFiles.length > 0 &&
      feesAvailable &&
      !feeReportsInsufficientFunds &&
      totalCost > 0 &&
      availableRobux == null;
    const canAfford =
      paidFiles.length === 0 ||
      (feesAvailable &&
        !feeReportsInsufficientFunds &&
        (totalCost === 0 || availableRobux == null || availableRobux >= totalCost));

    return {
      unaffordableFileIds,
      total,
      ready,
      invalid,
      invalidFileType,
      fileTooLarge,
      emptyFile,
      importing,
      processing,
      uploaded,
      moderationPending,
      approved,
      failed,
      retryableFailed,
      importable,
      chargeableVideo,
      queuedFeeVideo,
      completed,
      totalCost,
      queuedFeeTotal,
      costsUnavailable,
      balanceUnavailable,
      canAfford,
    };
  }, [availableRobux, consumedFeeTotalAtBalanceSnapshot, files, uploadFees]);

  const batchStatus: ImportBatchStatus = useMemo(() => {
    if (files.length === 0) {
      return 'empty';
    }
    if (importInProgress) {
      return 'importing';
    }
    const allDone = files.every(
      (f) =>
        isAlreadyImported(f.status) ||
        f.status === 'failed' ||
        isInvalidQueueStatus(f.status) ||
        batchStats.unaffordableFileIds.has(f.id),
    );
    if (allDone && files.some((f) => isAlreadyImported(f.status) || f.status === 'failed')) {
      const completedCount =
        lastImportStats?.completed ?? files.filter((f) => isAlreadyImported(f.status)).length;
      const failedCount =
        lastImportStats?.failed ?? files.filter((f) => f.status === 'failed').length;
      const skippedUnaffordableCount =
        lastImportStats?.skippedUnaffordable ?? batchStats.unaffordableFileIds.size;
      if (completedCount > 0 && (failedCount > 0 || skippedUnaffordableCount > 0)) {
        return 'complete_partial';
      }
      if (failedCount > 0 && completedCount === 0) {
        return 'complete_failed';
      }
      return 'complete_success';
    }
    if (files.some((f) => isInvalidQueueStatus(f.status))) {
      return 'has_invalid';
    }
    return 'ready';
  }, [batchStats.unaffordableFileIds, files, importInProgress, lastImportStats]);

  // --- Fetch upload fees from the real API ---

  const updateUploadFee = useCallback(
    (assetType: string, fee: UploadFeeInfo) => {
      const nextUploadFees = {
        ...uploadFeesRef.current,
        [assetType]: fee,
      };
      uploadFeesRef.current = nextUploadFees;
      setUploadFees(nextUploadFees);
      logInsufficientFunds(filesRef.current, nextUploadFees);
    },
    [logInsufficientFunds],
  );

  const fetchUploadFees = useCallback(
    async (fileTypes: Set<ImportableFileType>) => {
      setFeePricesLoading(true);
      const feesToFetch: string[] = [];
      for (const ft of fileTypes) {
        const feeKey = ASSET_TYPE_FOR_FEE[ft];
        if (feeKey && !uploadFeesRef.current[feeKey]?.isAvailable) {
          feesToFetch.push(feeKey);
        }
      }

      for (const assetType of feesToFetch) {
        try {
          if (assetType === 'Video') {
            // Video fee is hardcoded per asset-creation pattern
            updateUploadFee('Video', {
              price: VIDEO_UPLOAD_FEE_FALLBACK,
              isAvailable: true,
              canAfford: null,
            });
          } else {
            const response = await itemconfigurationClient.getItemUploadFee(
              V1ItemsUploadFeeGetAssetTypeEnum.NUMBER_3,
              undefined,
            );
            const { price } = response;
            if (price == null) {
              throw new Error('Upload fee response did not include a price');
            }
            updateUploadFee(assetType, {
              price,
              isAvailable: true,
              canAfford: response.canAfford ?? null,
            });
          }
        } catch {
          updateUploadFee(assetType, { price: 0, isAvailable: false, canAfford: null });
          analytics?.logError('fee_check_failed', {
            asset_type: assetType.toLowerCase(),
            creator_type: getCreatorType(defaultCreatorRef.current),
          });
        }
      }
      setFeePricesLoading(false);
    },
    [analytics, updateUploadFee],
  );

  const fetchCreatorBalance = useCallback(
    async (scope: InventoryScope | null, options?: { keepCurrentBalance?: boolean }) => {
      const requestId = ++balanceRequestIdRef.current;
      const ownerId = scope?.ownerId ?? authenticatedUserIdRef.current;
      setBalanceLoading(true);
      if (!options?.keepCurrentBalance) {
        availableRobuxRef.current = null;
        setAvailableRobux(null);
      }

      try {
        const response =
          scope?.ownerType === 'groups'
            ? await economyClient.getGroupCurrency(scope.groupId ?? ownerId)
            : await economyClient.getUserCurrency(ownerId);
        if (balanceRequestIdRef.current === requestId) {
          let nextConsumedFeeTotal = consumedFeeTotalAtBalanceSnapshotRef.current;
          if (!options?.keepCurrentBalance) {
            nextConsumedFeeTotal = getConsumedUploadFeeTotal(
              filesRef.current,
              uploadFeesRef.current,
            );
            consumedFeeTotalAtBalanceSnapshotRef.current = nextConsumedFeeTotal;
            setConsumedFeeTotalAtBalanceSnapshot(nextConsumedFeeTotal);
          }
          const nextAvailableRobux = response.robux ?? null;
          availableRobuxRef.current = nextAvailableRobux;
          setAvailableRobux(nextAvailableRobux);
          logInsufficientFunds(
            filesRef.current,
            uploadFeesRef.current,
            nextAvailableRobux,
            nextConsumedFeeTotal,
          );
        }
      } catch {
        if (balanceRequestIdRef.current === requestId) {
          availableRobuxRef.current = null;
          setAvailableRobux(null);
          logInsufficientFunds();
          analytics?.logError('balance_check_failed', {
            creator_type: getCreatorType(scope),
          });
        }
      } finally {
        if (balanceRequestIdRef.current === requestId) {
          setBalanceLoading(false);
        }
      }
    },
    [analytics, logInsufficientFunds],
  );

  // --- Actions ---

  const openImporter = useCallback(
    (scope?: InventoryScope, options?: OpenImporterOptions) => {
      if (scope) {
        setDefaultCreator(scope);
      }
      if (options?.onImportComplete) {
        onImportCompleteRef.current = options.onImportComplete;
      }
      onAssetUploadedRef.current = options?.onAssetUploaded ?? null;
      setAllowedFileTypes(options?.allowedFileTypes ?? null);
      const nextAllowedFileTypes = options?.allowedFileTypes;
      if (nextAllowedFileTypes) {
        setTypeFilterState((current) =>
          current === 'all' || nextAllowedFileTypes.some((fileType) => fileType === current)
            ? current
            : 'all',
        );
      }
      analytics?.logAction('open', {
        batch_status: batchStatus,
        creator_type: getCreatorType(scope ?? defaultCreatorRef.current),
        import_in_progress: importInProgress,
        queue_count: filesRef.current.length,
      });
      setIsOpen(true);
    },
    [analytics, batchStatus, importInProgress],
  );

  const closeImporter = useCallback(() => {
    analytics?.logAction('close', {
      batch_status: batchStatus,
      creator_type: getCreatorType(defaultCreatorRef.current),
      import_in_progress: importInProgress,
      queue_count: filesRef.current.length,
    });
    setIsOpen(false);
  }, [analytics, batchStatus, importInProgress]);

  const resetImporter = useCallback(() => {
    importAbortControllerRef.current?.abort();
    importAbortControllerRef.current = null;
    abortInFlightMultipartPurchases();
    filesRef.current = [];
    setFiles([]);
    setSearchFilter('');
    setTypeFilterState('all');
    setDefaultCreator(null);
    setShowConfirmation(false);
    setImportInProgress(false);
    setStoppingImport(false);
    setUploadFees({});
    uploadFeesRef.current = {};
    setFeePricesLoading(false);
    setBalanceLoading(false);
    setAvailableRobux(null);
    availableRobuxRef.current = null;
    setConsumedFeeTotalAtBalanceSnapshot(0);
    consumedFeeTotalAtBalanceSnapshotRef.current = 0;
    balanceRequestIdRef.current += 1;
    setLastImportStats(null);
    setImportProgress({ completed: 0, total: 0 });
    setStatusAlertDismissed(false);
    setRefreshCanceledUploadCount(0);
    activeBatchFileIdsRef.current.clear();
    activeBatchQueueStatsRef.current = {
      invalidCount: 0,
      skippedUnaffordableCount: 0,
    };
    insufficientFundsLoggedRef.current = false;
    lastLoggedSearchFilterRef.current = '';
    onImportCompleteRef.current = null;
    onAssetUploadedRef.current = null;
    onAssetUploadedByFileIdRef.current.clear();
    setAllowedFileTypes(null);
    clearPersistedImportQueue(authenticatedUserIdRef.current, queuePersistenceOwner);
  }, [abortInFlightMultipartPurchases, queuePersistenceOwner]);

  const captureOpener = useCallback(
    (): ImportOpener => ({ onAssetUploaded: onAssetUploadedRef.current }),
    [],
  );

  const addFiles = useCallback(
    (
      newFiles: File[],
      source?: ImportFileAddSource,
      opener?: ImportOpener,
    ): { added: number; rejected: number; overLimit: boolean } => {
      const filesToConsider = newFiles.filter((file) => !isIgnoredOperatingSystemFile(file.name));
      const currentCount = filesRef.current.filter(
        (file) => !isAlreadyImported(file.status),
      ).length;
      const availableSlots = MAX_BATCH_SIZE - currentCount;

      if (availableSlots <= 0) {
        const rejected = filesToConsider.length;
        analytics?.logAction('files_added', {
          added_count: 0,
          ...countAddedFileTypes(filesToConsider, supportedFileTypes),
          creator_type: getCreatorType(defaultCreator),
          queue_count: filesRef.current.length,
          rejected_count: rejected,
          ...(source == null ? {} : { source }),
        });
        if (rejected > 0) {
          analytics?.logError('batch_limit_exceeded', {
            creator_type: getCreatorType(defaultCreator),
            max_batch_size: MAX_BATCH_SIZE,
            rejected_count: rejected,
          });
        }
        return {
          added: 0,
          rejected,
          overLimit: rejected > 0,
        };
      }

      const filesToAdd = filesToConsider.slice(0, availableSlots);
      const rejected = filesToConsider.length - filesToAdd.length;

      const typesInBatch = new Set<ImportableFileType>();
      const validationErrorCounts = new Map<ImportFileError, number>();

      const importFiles: ImportFile[] = filesToAdd.map((file) => {
        const extension = getFileExtension(file.name);
        const fileType = classifyFileType(extension, supportedFileTypes);
        const validation = validateFile(file, extension, fileType);

        if (validation.valid) {
          typesInBatch.add(fileType);
        } else if (validation.errorType != null) {
          validationErrorCounts.set(
            validation.errorType,
            (validationErrorCounts.get(validation.errorType) ?? 0) + 1,
          );
        }

        return {
          id: generateFileId(),
          file,
          fileName: file.name,
          displayName: getDisplayNameFromFile(file.name),
          fileSize: file.size,
          fileType,
          extension,
          status: validation.valid
            ? 'ready'
            : validation.errorType === 'unsupported_file_type'
              ? 'invalid_file_type'
              : 'invalid',
          errorType: validation.errorType,
          errorParameters: validation.errorParameters,
          targetCreator: defaultCreator ?? undefined,
          pendingDescription: '',
        };
      });

      const nextQueueCount = filesRef.current.length + importFiles.length;
      const currentAssetUploadedCallback = opener
        ? opener.onAssetUploaded
        : onAssetUploadedRef.current;
      if (currentAssetUploadedCallback) {
        importFiles.forEach((importFile) => {
          onAssetUploadedByFileIdRef.current.set(importFile.id, currentAssetUploadedCallback);
        });
      }
      setFiles((prev) => {
        const next = [...prev, ...importFiles];
        filesRef.current = next;
        return next;
      });

      analytics?.logAction('files_added', {
        added_count: filesToAdd.length,
        ...countAddedFileTypes(filesToAdd, supportedFileTypes),
        creator_type: getCreatorType(defaultCreator),
        invalid_count: [...validationErrorCounts.values()].reduce((sum, count) => sum + count, 0),
        queue_count: nextQueueCount,
        rejected_count: rejected,
        ...(source == null ? {} : { source }),
      });
      validationErrorCounts.forEach((count, errorType) => {
        analytics?.logError(errorType, {
          creator_type: getCreatorType(defaultCreator),
          file_count: count,
        });
      });
      if (rejected > 0) {
        analytics?.logError('batch_limit_exceeded', {
          creator_type: getCreatorType(defaultCreator),
          max_batch_size: MAX_BATCH_SIZE,
          rejected_count: rejected,
        });
      }

      // Fetch fees for any new asset types that require payment
      if ([...typesInBatch].some((fileType) => ASSET_TYPE_FOR_FEE[fileType] != null)) {
        void fetchCreatorBalance(defaultCreator);
        void fetchUploadFees(typesInBatch);
      }

      return { added: filesToAdd.length, rejected, overLimit: rejected > 0 };
    },
    [analytics, defaultCreator, fetchCreatorBalance, fetchUploadFees, supportedFileTypes],
  );

  const removeFile = useCallback(
    (fileId: string) => {
      resetInsufficientFundsIfAffordable(filesRef.current.filter((file) => file.id !== fileId));
      onAssetUploadedByFileIdRef.current.delete(fileId);
      setFiles((prev) => {
        const next = prev.filter((f) => f.id !== fileId);
        filesRef.current = next;
        return next;
      });
      setLastImportStats(null);
    },
    [resetInsufficientFundsIfAffordable],
  );

  const clearQueue = useCallback(() => {
    if (importInProgress) {
      return;
    }
    filesRef.current = [];
    onAssetUploadedByFileIdRef.current.clear();
    insufficientFundsLoggedRef.current = false;
    setFiles([]);
    setLastImportStats(null);
    setStatusAlertDismissed(false);
  }, [importInProgress]);

  const retryCostCheck = useCallback(() => {
    const paidFileTypes = new Set(
      filesRef.current.filter(isUnpaidFeeFile).map((file) => file.fileType),
    );
    if (paidFileTypes.size === 0) {
      return;
    }
    analytics?.logAction('retry_cost_check', {
      creator_type: getCreatorType(defaultCreatorRef.current),
      file_count: filesRef.current.filter(isUnpaidFeeFile).length,
    });
    void fetchCreatorBalance(defaultCreatorRef.current);
    void fetchUploadFees(paidFileTypes);
  }, [analytics, fetchCreatorBalance, fetchUploadFees]);

  const confirmCosts = useCallback(() => {
    const unaffordableFileIds = getUnaffordableFileIds(
      filesRef.current,
      uploadFeesRef.current,
      availableRobux,
      consumedFeeTotalAtBalanceSnapshot,
    );
    const confirmedPaidFiles = filesRef.current.filter(
      (file) => isReadyImportFile(file, unaffordableFileIds) && isUnpaidFeeFile(file),
    );
    analytics?.logAction('confirm_cost', {
      asset_count: confirmedPaidFiles.length,
      creator_type: getCreatorType(defaultCreatorRef.current),
      total_cost: sumUploadFees(confirmedPaidFiles, uploadFeesRef.current),
    });
    const confirmedFiles = filesRef.current.map((f) => {
      if (
        (f.fileType === 'audio' || f.fileType === 'video') &&
        isReadyImportFile(f, unaffordableFileIds)
      ) {
        return { ...f, settings: { ...f.settings, costConfirmed: true } };
      }
      return f;
    });
    filesRef.current = confirmedFiles;
    setFiles(confirmedFiles);
    setShowConfirmation(false);
  }, [analytics, availableRobux, consumedFeeTotalAtBalanceSnapshot]);

  const cancelCostConfirmation = useCallback(() => {
    const unaffordableFileIds = getUnaffordableFileIds(
      filesRef.current,
      uploadFeesRef.current,
      availableRobux,
      consumedFeeTotalAtBalanceSnapshot,
    );
    const unconfirmedPaidFiles = filesRef.current.filter(
      (file) => isReadyImportFile(file, unaffordableFileIds) && isUnpaidFeeFile(file),
    );
    analytics?.logAction('cancel_cost_confirmation', {
      asset_count: unconfirmedPaidFiles.length,
      creator_type: getCreatorType(defaultCreatorRef.current),
      total_cost: sumUploadFees(unconfirmedPaidFiles, uploadFeesRef.current),
    });
    setShowConfirmation(false);
  }, [analytics, availableRobux, consumedFeeTotalAtBalanceSnapshot]);

  // Real import using Assets Upload API.
  const startImport = useCallback(async () => {
    if (importInProgress) {
      return;
    }

    // Read latest state from refs to avoid stale closures
    const currentFiles = filesRef.current;
    const currentCreator = defaultCreatorRef.current;
    const currentUploadFees = uploadFeesRef.current;
    const unaffordableFileIds = getUnaffordableFileIds(
      currentFiles,
      currentUploadFees,
      availableRobux,
      consumedFeeTotalAtBalanceSnapshot,
    );
    const skippedUnaffordableCount = unaffordableFileIds.size;
    const filesToImport = currentFiles.filter((file) =>
      isReadyImportFile(file, unaffordableFileIds),
    );

    if (filesToImport.length === 0) {
      return;
    }

    const paidFiles = filesToImport.filter(isUnpaidFeeFile);
    const paidFilesCost = paidFiles.reduce((total, file) => {
      const feeKey = ASSET_TYPE_FOR_FEE[file.fileType];
      return total + (feeKey == null ? 0 : (currentUploadFees[feeKey]?.price ?? 0));
    }, 0);
    const paidFeesAvailable = paidFiles.every((file) => {
      const feeKey = ASSET_TYPE_FOR_FEE[file.fileType];
      return feeKey != null && (currentUploadFees[feeKey]?.isAvailable ?? false);
    });
    const feeReportsInsufficientFunds = paidFiles.some((file) => {
      const feeKey = ASSET_TYPE_FOR_FEE[file.fileType];
      return feeKey != null && currentUploadFees[feeKey]?.canAfford === false;
    });
    const canAffordPaidFiles =
      paidFilesCost === 0 || availableRobux == null || availableRobux >= paidFilesCost;

    if (
      paidFiles.length > 0 &&
      (feePricesLoading ||
        balanceLoading ||
        !paidFeesAvailable ||
        feeReportsInsufficientFunds ||
        !canAffordPaidFiles)
    ) {
      return;
    }

    // Check if audio/video needs confirmation
    const hasUnconfirmedPaidAssets = paidFiles.some((file) => !file.settings?.costConfirmed);
    const hasPaidCost = paidFiles.some((f) => {
      const feeKey = ASSET_TYPE_FOR_FEE[f.fileType];
      return feeKey != null && (currentUploadFees[feeKey]?.price ?? 0) > 0;
    });

    if (hasUnconfirmedPaidAssets && hasPaidCost) {
      setShowConfirmation(true);
      return;
    }

    const invalidCount = currentFiles.filter((file) => isInvalidQueueStatus(file.status)).length;
    analytics?.logAction('start_import', {
      attempted_count: filesToImport.length,
      creator_type: getCreatorType(currentCreator),
      invalid_count: invalidCount,
      queue_count: currentFiles.length,
      skipped_unaffordable_count: skippedUnaffordableCount,
      total_cost: paidFilesCost,
    });

    const abortController = new AbortController();
    importAbortControllerRef.current = abortController;
    const { signal } = abortController;

    setImportInProgress(true);
    setStatusAlertDismissed(false);

    setImportProgress({ completed: 0, total: filesToImport.length });

    const filesToImportIds = new Set(filesToImport.map((file) => file.id));
    activeBatchFileIdsRef.current = new Set(filesToImportIds);
    activeBatchQueueStatsRef.current = {
      invalidCount,
      skippedUnaffordableCount,
    };
    setFiles((prev) => {
      const next = prev.map((f) =>
        filesToImportIds.has(f.id) ? { ...f, status: 'importing' as const, progress: 0 } : f,
      );
      filesRef.current = next;
      return next;
    });

    // Upload all files to the selected creator's root inventory. Local folder paths are ignored.
    const scope = currentCreator;
    const latestUserId = authenticatedUserIdRef.current;
    const ownerId = scope?.ownerId ?? latestUserId;

    if (!ownerId) {
      setFiles((prev) => {
        const next = prev.map((f) =>
          filesToImportIds.has(f.id)
            ? {
                ...f,
                status: 'failed' as const,
                errorType: 'missing_creator_scope' as const,
              }
            : f,
        );
        filesRef.current = next;
        return next;
      });
      setLastImportStats({ completed: 0, failed: filesToImport.length, skippedUnaffordable: 0 });
      analytics?.logError('missing_creator_scope', {
        creator_type: getCreatorType(currentCreator),
        file_count: filesToImport.length,
      });
      analytics?.logBatchResult('failed', {
        attempted_count: filesToImport.length,
        completed_count: 0,
        creator_type: getCreatorType(currentCreator),
        failed_count: filesToImport.length,
        invalid_count: invalidCount,
        skipped_unaffordable_count: skippedUnaffordableCount,
      });
      activeBatchFileIdsRef.current.clear();
      activeBatchQueueStatsRef.current = {
        invalidCount: 0,
        skippedUnaffordableCount: 0,
      };
      if (importAbortControllerRef.current === abortController) {
        importAbortControllerRef.current = null;
      }
      setImportInProgress(false);
      return;
    }

    const applyFileUpdate = (fileId: string, updater: (file: ImportFile) => ImportFile) => {
      setFiles((prev) => {
        if (signal.aborted) {
          return prev;
        }
        const next = prev.map((file) => (file.id === fileId ? updater(file) : file));
        filesRef.current = next;
        return next;
      });
    };

    const persistChargedOperation = (
      fileId: string,
      operationId: string,
      canAbortMultipart: boolean,
    ) => {
      if (signal.aborted) {
        return;
      }
      uploadChargeSessionsRef.current.set(fileId, { operationId, canAbortMultipart });
      setFiles((prev) => {
        const next = prev.map((file) =>
          file.id === fileId
            ? { ...file, operationId, multipartAbortable: canAbortMultipart }
            : file,
        );
        filesRef.current = next;
        persistImportQueue(authenticatedUserIdRef.current, next, queuePersistenceOwner);
        return next;
      });
    };

    const markMultipartNoLongerAbortable = (fileId: string) => {
      const session = uploadChargeSessionsRef.current.get(fileId);
      if (session != null) {
        session.canAbortMultipart = false;
      }
      if (signal.aborted) {
        return;
      }
      setFiles((prev) => {
        const next = prev.map((file) =>
          file.id === fileId ? { ...file, multipartAbortable: false } : file,
        );
        filesRef.current = next;
        persistImportQueue(authenticatedUserIdRef.current, next, queuePersistenceOwner);
        return next;
      });
    };

    const markMultipartAborted = (fileId: string, operationId: string) => {
      const session = uploadChargeSessionsRef.current.get(fileId);
      if (session?.operationId === operationId) {
        uploadChargeSessionsRef.current.delete(fileId);
      }
      setFiles((prev) => {
        const next = prev.map((file) =>
          file.id === fileId && file.operationId === operationId
            ? {
                ...file,
                operationId: undefined,
                multipartAbortable: undefined,
                processingStartedAt: undefined,
              }
            : file,
        );
        filesRef.current = next;
        persistImportQueue(authenticatedUserIdRef.current, next, queuePersistenceOwner);
        return next;
      });
    };

    const uploadErrorCounts = new Map<ImportAnalyticsError, number>();
    const recordUploadError = (errorType: ImportAnalyticsError) => {
      uploadErrorCounts.set(errorType, (uploadErrorCounts.get(errorType) ?? 0) + 1);
    };

    // Upload files in parallel (max 4 concurrent).
    const uploadFile = async (
      currentFile: ImportFile,
    ): Promise<'success' | 'failed' | 'canceled'> => {
      if (signal.aborted) {
        return 'canceled';
      }
      const fileScope = currentFile.targetCreator ?? scope;
      const fileScopeOwnerId = fileScope?.ownerId ?? latestUserId;
      if (!fileScopeOwnerId) {
        applyFileUpdate(currentFile.id, (file) => ({
          ...file,
          status: 'failed',
          errorType: 'missing_creator_scope',
          progress: undefined,
        }));
        recordUploadError('missing_creator_scope');
        return 'failed';
      }
      const creator: Creator =
        fileScope?.ownerType === 'groups' && fileScope.groupId != null
          ? { groupId: fileScope.groupId }
          : { userId: fileScopeOwnerId };

      const assetType = FILE_TYPE_TO_ASSET_TYPE[currentFile.fileType];
      if (!assetType) {
        applyFileUpdate(currentFile.id, (file) => ({
          ...file,
          status: 'failed',
          errorType: 'unsupported_asset_type',
          progress: undefined,
        }));
        recordUploadError('unsupported_asset_type');
        return 'failed';
      }

      // Determine expected price for audio/video
      const feeKey = ASSET_TYPE_FOR_FEE[currentFile.fileType];
      const expectedPrice = feeKey
        ? (currentUploadFees[feeKey]?.price ??
          (currentFile.fileType === 'video' ? VIDEO_UPLOAD_FEE_FALLBACK : 0))
        : undefined;

      const requestInfo: AssetUploadRequest = {
        assetType,
        displayName: currentFile.displayName,
        description: currentFile.pendingDescription?.trim() ?? '',
        creationContext: {
          creator,
          ...(expectedPrice != null && expectedPrice > 0 && { expectedPrice }),
        },
      };

      try {
        let operationId = currentFile.operationId;
        const useMultipart = currentFile.fileSize > MULTIPART_UPLOAD_THRESHOLD_BYTES;
        const hasLocalFileBytes = currentFile.file.size > 0;

        if (operationId == null && !hasLocalFileBytes) {
          applyFileUpdate(currentFile.id, (file) => ({
            ...file,
            status: 'failed',
            errorType: 'upload_failed',
            progress: undefined,
          }));
          recordUploadError('upload_failed');
          return 'failed';
        }

        if (operationId != null && currentFile.multipartAbortable === true) {
          try {
            await assetsUploadApiClient.abortMultipartUpload(operationId);
          } catch {
            applyFileUpdate(currentFile.id, (file) => ({
              ...file,
              status: 'failed',
              operationId,
              multipartAbortable: true,
              progress: undefined,
              errorType: 'upload_failed',
            }));
            recordUploadError('upload_failed');
            return 'failed';
          }
          uploadChargeSessionsRef.current.delete(currentFile.id);
          operationId = undefined;
          applyFileUpdate(currentFile.id, (file) => ({
            ...file,
            operationId: undefined,
            multipartAbortable: undefined,
          }));
          if (!hasLocalFileBytes) {
            applyFileUpdate(currentFile.id, (file) => ({
              ...file,
              status: 'failed',
              errorType: 'upload_failed',
              progress: undefined,
            }));
            recordUploadError('upload_failed');
            return 'failed';
          }
        }

        if (operationId == null && useMultipart) {
          operationId = await withImportFileOwnership(
            latestUserId,
            queuePersistenceOwner,
            currentFile.id,
            async () => {
              try {
                return await assetsUploadApiClient.createAssetAndGetOperationIdWithMultipart(
                  requestInfo,
                  currentFile.file,
                  false,
                  (progress) => {
                    applyFileUpdate(currentFile.id, (file) => ({ ...file, progress }));
                  },
                  signal,
                  (startedOperationId) => {
                    persistChargedOperation(currentFile.id, startedOperationId, true);
                  },
                  () => {
                    markMultipartNoLongerAbortable(currentFile.id);
                  },
                  (abortedOperationId) => {
                    markMultipartAborted(currentFile.id, abortedOperationId);
                  },
                );
              } catch (error) {
                if (signal.aborted) {
                  await uploadChargeSessionsRef.current.get(currentFile.id)?.abortPromise;
                }
                throw error;
              }
            },
          );
        } else {
          operationId ??= await assetsUploadApiClient.createAssetAndGetOperationId(
            requestInfo,
            currentFile.file,
            false,
            signal,
          );
        }

        if (signal.aborted) {
          return 'canceled';
        }

        const processingStartedAt = Date.now();
        persistChargedOperation(currentFile.id, operationId, false);
        applyFileUpdate(currentFile.id, (file) => ({
          ...file,
          status: 'processing',
          progress: 100,
          processingStartedAt,
        }));

        uploadChargeSessionsRef.current.delete(currentFile.id);
        startProcessingPoll(currentFile.id, operationId, processingStartedAt);
        if (!signal.aborted) {
          setImportProgress((prev) => ({ ...prev, completed: prev.completed + 1 }));
        }
        return 'success';
      } catch (e) {
        if (signal.aborted || isAbortError(e)) {
          return 'canceled';
        }
        applyFileUpdate(currentFile.id, (file) => ({
          ...file,
          status: 'failed',
          progress: undefined,
          errorType: 'upload_failed',
          errorParameters: undefined,
          operationId:
            uploadChargeSessionsRef.current.get(currentFile.id)?.operationId ?? file.operationId,
        }));
        recordUploadError('upload_failed');
        return 'failed';
      }
    };

    // Run uploads with bounded concurrency (4 at a time)
    const CONCURRENCY = 4;
    let lastCompleted = 0;
    let lastFailed = 0;
    for (let i = 0; i < filesToImport.length; i += CONCURRENCY) {
      if (signal.aborted) {
        break;
      }
      const chunkResults = await Promise.allSettled(
        filesToImport.slice(i, i + CONCURRENCY).map(uploadFile),
      );
      for (const result of chunkResults) {
        if (result.status === 'fulfilled') {
          if (result.value === 'success') {
            lastCompleted += 1;
          } else if (result.value === 'failed') {
            lastFailed += 1;
          }
        } else {
          lastFailed += 1;
          recordUploadError('upload_failed');
        }
      }
    }

    if (importAbortControllerRef.current !== abortController) {
      return;
    }
    importAbortControllerRef.current = null;

    if (signal.aborted) {
      setFiles((prev) => {
        const next = prev.map((file) =>
          settleCanceledImportFile(
            file,
            uploadChargeSessionsRef.current.get(file.id),
            file.multipartAbortable !== true,
          ),
        );
        filesRef.current = next;
        return next;
      });
      setImportInProgress(false);
      return;
    }

    const batchResult: ImportAnalyticsBatchResult =
      lastCompleted === 0 && lastFailed > 0
        ? 'failed'
        : lastFailed > 0 || skippedUnaffordableCount > 0
          ? 'partial_failure'
          : 'success';
    const lastStats = {
      completed: lastCompleted,
      failed: lastFailed,
      skippedUnaffordable: skippedUnaffordableCount,
    };
    setLastImportStats(lastStats);
    uploadErrorCounts.forEach((count, errorType) => {
      analytics?.logError(errorType, {
        creator_type: getCreatorType(currentCreator),
        file_count: count,
      });
    });
    analytics?.logBatchResult(batchResult, {
      attempted_count: filesToImport.length,
      completed_count: lastCompleted,
      creator_type: getCreatorType(currentCreator),
      failed_count: lastFailed,
      invalid_count: invalidCount,
      skipped_unaffordable_count: skippedUnaffordableCount,
    });
    activeBatchFileIdsRef.current.clear();
    activeBatchQueueStatsRef.current = {
      invalidCount: 0,
      skippedUnaffordableCount: 0,
    };
    setImportInProgress(false);
    void fetchCreatorBalance(defaultCreatorRef.current, { keepCurrentBalance: true });
  }, [
    analytics,
    availableRobux,
    consumedFeeTotalAtBalanceSnapshot,
    balanceLoading,
    feePricesLoading,
    fetchCreatorBalance,
    importInProgress,
    queuePersistenceOwner,
    startProcessingPoll,
  ]);

  const stopImport = useCallback(() => {
    const controller = importAbortControllerRef.current;
    if (controller == null || controller.signal.aborted) {
      return;
    }
    const activeBatchFiles = filesRef.current.filter((file) =>
      activeBatchFileIdsRef.current.has(file.id),
    );
    analytics?.logAction('cancel_import', {
      attempted_count: activeBatchFileIdsRef.current.size,
      completed_count: activeBatchFiles.filter((file) => isAlreadyImported(file.status)).length,
      creator_type: getCreatorType(defaultCreatorRef.current),
      failed_count: activeBatchFiles.filter((file) => file.status === 'failed').length,
    });
    setStoppingImport(true);
    controller.abort();
    importAbortControllerRef.current = null;

    const sessions = uploadChargeSessionsRef.current;
    const abortEntries = [...sessions.entries()].filter(([, session]) => session.canAbortMultipart);
    for (const [fileId, session] of sessions) {
      if (!session.canAbortMultipart) {
        const file = filesRef.current.find((current) => current.id === fileId);
        startProcessingPoll(fileId, session.operationId, file?.processingStartedAt ?? Date.now());
      }
    }

    const applyCanceledState = (successfulAbortIds: Set<string>) => {
      const next = filesRef.current.map((file) => {
        if (file.status !== 'importing') {
          return file;
        }
        const session = sessions.get(file.id);
        const abortSucceeded =
          session?.canAbortMultipart !== true || successfulAbortIds.has(file.id);
        const settled = settleCanceledImportFile(file, session, abortSucceeded);
        if (session?.canAbortMultipart === true && abortSucceeded) {
          sessions.delete(file.id);
        }
        return settled;
      });
      filesRef.current = next;
      setFiles(next);

      const attemptedCount = activeBatchFileIdsRef.current.size;
      if (attemptedCount > 0) {
        const canceledBatchFiles = next.filter((file) =>
          activeBatchFileIdsRef.current.has(file.id),
        );
        const completedCount = canceledBatchFiles.filter((file) =>
          isAlreadyImported(file.status),
        ).length;
        const failedCount = canceledBatchFiles.filter((file) => file.status === 'failed').length;
        if (failedCount > 0) {
          analytics?.logError('upload_failed', {
            creator_type: getCreatorType(defaultCreatorRef.current),
            file_count: failedCount,
          });
        }
        analytics?.logBatchResult('canceled', {
          attempted_count: attemptedCount,
          canceled_count: Math.max(attemptedCount - completedCount - failedCount, 0),
          completed_count: completedCount,
          creator_type: getCreatorType(defaultCreatorRef.current),
          failed_count: failedCount,
          invalid_count: activeBatchQueueStatsRef.current.invalidCount,
          skipped_unaffordable_count: activeBatchQueueStatsRef.current.skippedUnaffordableCount,
        });
        activeBatchFileIdsRef.current.clear();
        activeBatchQueueStatsRef.current = {
          invalidCount: 0,
          skippedUnaffordableCount: 0,
        };
      }
      setLastImportStats(null);
      setImportProgress({ completed: 0, total: 0 });
      setImportInProgress(false);
      setStoppingImport(false);
    };

    if (abortEntries.length === 0) {
      applyCanceledState(new Set());
      return;
    }

    const abortResults = abortEntries.map(([fileId, session]) => {
      const abortPromise = assetsUploadApiClient.abortMultipartUpload(session.operationId).then(
        () => true,
        () => false,
      );
      session.abortPromise = abortPromise;
      return abortPromise.then((succeeded) => ({ fileId, succeeded }));
    });
    void Promise.all(abortResults).then((results) => {
      const successfulAbortIds = new Set(
        results.filter((result) => result.succeeded).map((result) => result.fileId),
      );
      applyCanceledState(successfulAbortIds);
    });
  }, [analytics, startProcessingPoll]);

  const retryFailed = useCallback(() => {
    const retryableCount = filesRef.current.filter(isRetryableFailedImportFile).length;
    analytics?.logAction('retry_failed', {
      creator_type: getCreatorType(defaultCreatorRef.current),
      file_count: retryableCount,
    });
    setStatusAlertDismissed(false);
    setFiles((prev) =>
      prev.map((f) => {
        if (!isRetryableFailedImportFile(f)) {
          return f;
        }
        return {
          ...f,
          status: 'ready' as const,
          errorType: undefined,
          errorParameters: undefined,
          progress: undefined,
        };
      }),
    );
  }, [analytics]);

  const purchaseRobux = useCallback(() => {
    const unaffordableFileIds = getUnaffordableFileIds(
      filesRef.current,
      uploadFeesRef.current,
      availableRobuxRef.current,
      consumedFeeTotalAtBalanceSnapshotRef.current,
    );
    analytics?.logAction('purchase_robux', {
      creator_type: getCreatorType(defaultCreatorRef.current),
      total_cost: sumUploadFees(filesRef.current.filter(isUnpaidFeeFile), uploadFeesRef.current),
      unaffordable_count: unaffordableFileIds.size,
    });
  }, [analytics]);

  const dismissStatusAlert = useCallback(() => {
    setStatusAlertDismissed(true);
  }, []);

  const clearRefreshCanceledUploads = useCallback(() => {
    setRefreshCanceledUploadCount(0);
  }, []);

  return useMemo(
    () => ({
      isOpen,
      files,
      filteredFiles,
      searchFilter,
      typeFilter,
      defaultCreator,
      showConfirmation,
      importInProgress,
      stoppingImport,
      feesLoading,
      lastImportStats,
      importProgress,
      statusAlertDismissed,
      refreshCanceledUploadCount,
      batchStats,
      batchStatus,
      supportedFileTypes,
      openImporter,
      closeImporter,
      resetImporter,
      addFiles,
      captureOpener,
      removeFile,
      clearQueue,
      cancelCostConfirmation,
      confirmCosts,
      startImport,
      stopImport,
      retryFailed,
      retryCostCheck,
      purchaseRobux,
      dismissStatusAlert,
      clearRefreshCanceledUploads,
      commitSearchFilter,
      setSearchFilter,
      setTypeFilter,
    }),
    [
      addFiles,
      batchStats,
      batchStatus,
      cancelCostConfirmation,
      captureOpener,
      clearQueue,
      clearRefreshCanceledUploads,
      closeImporter,
      commitSearchFilter,
      confirmCosts,
      defaultCreator,
      dismissStatusAlert,
      feesLoading,
      files,
      filteredFiles,
      importInProgress,
      importProgress,
      isOpen,
      lastImportStats,
      openImporter,
      purchaseRobux,
      refreshCanceledUploadCount,
      removeFile,
      resetImporter,
      retryFailed,
      retryCostCheck,
      searchFilter,
      setSearchFilter,
      setTypeFilter,
      showConfirmation,
      startImport,
      statusAlertDismissed,
      stopImport,
      stoppingImport,
      supportedFileTypes,
      typeFilter,
    ],
  );
}

export type ImportStore = ReturnType<typeof useImportStore>;
