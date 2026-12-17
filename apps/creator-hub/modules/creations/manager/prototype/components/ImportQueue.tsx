import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FunctionComponent,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import {
  Alert,
  Button,
  Dropdown,
  EducationalTooltip,
  EducationalTooltipBody,
  EducationalTooltipContent,
  EducationalTooltipDescription,
  EducationalTooltipTrigger,
  Icon,
  IconButton,
  Link,
  Menu,
  MenuItem,
  ProgressBar,
  ProgressCircle,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
  TextInput,
  clsx,
} from '@rbx/foundation-ui';
import Asset from '@modules/miscellaneous/common/enums/Asset';
import useStudio, { EStudioTaskType } from '@modules/miscellaneous/hooks/useStudio';
import { dashboard, docs } from '@modules/miscellaneous/urls/creatorHub';
import { BUY_ROBUX_CTX_CREATOR_HUB, getBuyRobuxUrl } from '@modules/miscellaneous/urls/www';
import { useSnackbar } from '@modules/monetization-shared/snackbar/actions';
import { useImport } from '../ImportContext';
import {
  IMPORT_LIMITS,
  SUPPORTED_EXTENSIONS,
  pickDirectoryFiles,
  resolveDroppedItems,
  type ImportFileAddSource,
  type ImportOpener,
  type ImportableFileType,
  type SupportedImportableFileType,
} from '../importStore';
import useImportQueueTranslations from '../useImportQueueTranslations';
import ImportCostConfirmation from './ImportCostConfirmation';
import ImportFileRow from './ImportFileRow';
import ImportStatusAlert from './ImportStatusAlert';

type ImportTypeFilter = ImportableFileType | 'all';

const isImportTypeFilter = (
  value: string,
  supportedFileTypes: readonly SupportedImportableFileType[],
): value is ImportTypeFilter =>
  value === 'all' || supportedFileTypes.some((fileType) => fileType === value);

// EducationalTooltipDescription ships text-body-medium; put label-medium on the inner
// wrapper so the two typography tokens do not collide on the same node.
const TOOLTIP_TEXT_CLASSES = 'flex flex-col gap-small text-label-medium';

const ImportQueue: FunctionComponent = () => {
  const translations = useImportQueueTranslations();
  const { enqueue } = useSnackbar();
  const importStore = useImport();
  const studio = useStudio();
  const { isCompatible: isStudioCompatible, open: openStudio } = studio;
  const studioDialog: ReactElement = studio.dialog;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  // Tracked as state so the observer below re-attaches whenever the sheet mounts a new list node.
  const [queueListElement, setQueueListElement] = useState<HTMLDivElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [queueScrollbarGutter, setQueueScrollbarGutter] = useState(0);
  const [batchLimitExceeded, setBatchLimitExceeded] = useState(false);

  const {
    isOpen,
    defaultCreator,
    files,
    filteredFiles,
    searchFilter,
    typeFilter,
    showConfirmation,
    importInProgress,
    stoppingImport,
    feesLoading,
    batchStats,
    batchStatus,
    supportedFileTypes,
    importProgress,
    statusAlertDismissed,
    refreshCanceledUploadCount,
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
  } = importStore;

  const remainingBatchSlots = Math.max(
    IMPORT_LIMITS.maxBatchSize - (batchStats.total - batchStats.completed),
    0,
  );
  const hasCompletedBatch = batchStatus === 'complete_partial' || batchStatus === 'complete_failed';
  const showStatusAlert = hasCompletedBatch && !statusAlertDismissed;
  const hasUnaffordableFiles = batchStats.unaffordableFileIds.size > 0;
  const canPurchaseRobux = defaultCreator?.ownerType === 'users';
  const footerInvalidCount = batchStats.invalid + batchStats.unaffordableFileIds.size;
  const invalidIssueLabels = [
    batchStats.invalidFileType > 0
      ? translations.invalidFileTypeIssue(batchStats.invalidFileType)
      : undefined,
    batchStats.fileTooLarge > 0
      ? translations.fileTooLargeIssue(batchStats.fileTooLarge)
      : undefined,
    batchStats.emptyFile > 0 ? translations.emptyFileIssue(batchStats.emptyFile) : undefined,
    hasUnaffordableFiles ? translations.insufficientRobux : undefined,
  ].flatMap((label) => (label == null ? [] : [label]));
  const buyMoreRobuxLink = canPurchaseRobux ? (
    <Link
      href={getBuyRobuxUrl(BUY_ROBUX_CTX_CREATOR_HUB)}
      isExternal
      target='_blank'
      rel='noreferrer'
      variant='Inline'
      underline='always'
      onClick={purchaseRobux}>
      {translations.buyMoreRobux}
    </Link>
  ) : null;
  const uploadFeeDetails = (
    <>
      <span>{translations.costConfirmationDescription}</span>
      <span>{translations.uploadFeeBreakdown(batchStats.queuedFeeVideo)}</span>
    </>
  );
  const uploadFeeLabel = (
    <Link
      as='button'
      type='button'
      variant='Inline'
      underline='none'
      className='inline-flex items-center gap-xxsmall content-default text-body-medium self-start'>
      {translations.queuedUploadFee(
        batchStats.queuedFeeTotal.toLocaleString(),
        <Icon name='icon-filled-robux' size='Small' aria-label={translations.robux} />,
      )}
    </Link>
  );

  useEffect(() => {
    if (refreshCanceledUploadCount === 0) {
      return;
    }
    enqueue({
      title: translations.refreshCanceledUploads,
    });
    clearRefreshCanceledUploads();
  }, [clearRefreshCanceledUploads, enqueue, refreshCanceledUploadCount, translations]);

  const handleFileSelect = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFolderInputRef = useCallback((element: HTMLInputElement | null) => {
    folderInputRef.current = element;
    element?.setAttribute('webkitdirectory', '');
  }, []);

  const handleCloseImporter = useCallback(() => {
    if (files.length === 0) {
      resetImporter();
      setBatchLimitExceeded(false);
    }
    if (showStatusAlert && !importInProgress) {
      dismissStatusAlert();
    }
    closeImporter();
  }, [
    closeImporter,
    dismissStatusAlert,
    files.length,
    importInProgress,
    resetImporter,
    showStatusAlert,
  ]);

  const handleClearQueue = useCallback(() => {
    clearQueue();
    setBatchLimitExceeded(false);
  }, [clearQueue]);

  const handleDismissBatchLimitExceeded = useCallback(() => {
    setBatchLimitExceeded(false);
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchFilter('');
    commitSearchFilter('');
  }, [commitSearchFilter, setSearchFilter]);

  const handleSearchCommit = useCallback(() => {
    commitSearchFilter();
  }, [commitSearchFilter]);

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        commitSearchFilter();
      }
    },
    [commitSearchFilter],
  );

  const handleCancelCostConfirmation = useCallback(() => {
    cancelCostConfirmation();
  }, [cancelCostConfirmation]);

  const handleConfirmCostConfirmation = useCallback(() => {
    confirmCosts();
    void startImport();
  }, [confirmCosts, startImport]);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        handleCloseImporter();
      }
    },
    [handleCloseImporter],
  );

  // `scrollbar-gutter: stable` reserves the scrollbar inside the list, which would inset the rows
  // relative to the toolbar above. Measure the reserved width — 0 on platforms with overlay
  // scrollbars — so the list can be pulled into the sheet's right padding by exactly that much.
  useLayoutEffect(() => {
    const updateScrollbarGutter = () => {
      setQueueScrollbarGutter(
        queueListElement == null ? 0 : queueListElement.offsetWidth - queueListElement.clientWidth,
      );
    };

    updateScrollbarGutter();
    if (queueListElement == null) {
      return undefined;
    }

    const observer = new ResizeObserver(updateScrollbarGutter);
    observer.observe(queueListElement);
    return () => observer.disconnect();
  }, [queueListElement]);

  const addFilesWithFeedback = useCallback(
    (selectedFiles: File[], source: ImportFileAddSource, opener?: ImportOpener) => {
      const result = addFiles(selectedFiles, source, opener);
      setBatchLimitExceeded(result.overLimit);
    },
    [addFiles],
  );

  // The directory picker avoids the extra "Upload N files?" confirmation that Chrome forces on
  // `<input webkitdirectory>`. Browsers without it (Safari, Firefox) fall back to that input.
  const handleFolderSelect = useCallback(() => {
    void (async () => {
      const opener = captureOpener();
      let selectedFiles: File[] | undefined;
      try {
        selectedFiles = await pickDirectoryFiles(remainingBatchSlots + 1);
      } catch {
        selectedFiles = undefined;
      }
      if (selectedFiles == null) {
        folderInputRef.current?.click();
        return;
      }
      if (selectedFiles.length > 0) {
        addFilesWithFeedback(selectedFiles, 'browse_folder', opener);
      }
    })();
  }, [addFilesWithFeedback, captureOpener, remainingBatchSlots]);

  const handleFilesChosen = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = Array.from(event.target.files ?? []);
      if (selectedFiles.length > 0) {
        addFilesWithFeedback(
          selectedFiles,
          event.target === folderInputRef.current ? 'browse_folder' : 'browse_files',
        );
      }
      if (fileInputRef.current != null) {
        fileInputRef.current.value = '';
      }
      if (folderInputRef.current != null) {
        folderInputRef.current.value = '';
      }
    },
    [addFilesWithFeedback],
  );

  const handleDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    async (event: DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragOver(false);
      const opener = captureOpener();
      const droppedFiles = await resolveDroppedItems(event.dataTransfer, remainingBatchSlots + 1);
      if (droppedFiles.length > 0) {
        addFilesWithFeedback(droppedFiles, 'drag_drop', opener);
      }
    },
    [addFilesWithFeedback, captureOpener, remainingBatchSlots],
  );

  const handleOpenStudio = useCallback(() => {
    openStudio({ task: EStudioTaskType.Default });
  }, [openStudio]);

  const assetTypeLabels: Record<SupportedImportableFileType, string> = {
    image: translations.decalsAssetType,
    audio: translations.fileTypeLabels.audio,
    video: translations.fileTypeLabels.video,
    text: translations.fileTypeLabels.text,
  };
  const supportedExtensions = supportedFileTypes
    .flatMap((fileType) => SUPPORTED_EXTENSIONS[fileType])
    .join(',');
  const supportedAssetTypeEntries = supportedFileTypes.map((fileType) => ({
    label: assetTypeLabels[fileType],
    extensions: SUPPORTED_EXTENSIONS[fileType],
  }));
  const videoCount = batchStats.chargeableVideo;

  return (
    <>
      <SheetRoot open={isOpen} onOpenChange={handleOpenChange}>
        {isOpen && (
          <SheetContent
            largeScreenVariant='side'
            closeLabel={translations.closeAssetImporter}
            largeScreenClassName='![max-width:460px]'>
            <SheetTitle>{translations.importAssets}</SheetTitle>
            {defaultCreator?.ownerName ? (
              <SheetDescription>
                <div className='padding-left-xlarge padding-right-large padding-bottom-medium text-title-medium content-muted'>
                  {translations.uploadingTo(defaultCreator.ownerName)}
                </div>
              </SheetDescription>
            ) : null}
            <SheetBody
              hasPaddingX={false}
              className='relative flex grow-1 flex-col min-height-0 [overflow:hidden] padding-left-xlarge padding-right-large padding-y-none'>
              {/* oxlint-disable-next-line react/forbid-elements -- Foundation Web has no file-picker input component. */}
              <input
                ref={fileInputRef}
                type='file'
                multiple
                accept={supportedExtensions}
                className='hidden'
                onChange={handleFilesChosen}
              />
              {/* oxlint-disable-next-line react/forbid-elements -- Foundation Web has no directory-picker input component. */}
              <input
                ref={handleFolderInputRef}
                type='file'
                multiple
                className='hidden'
                onChange={handleFilesChosen}
              />

              {/* Intentionally unclipped horizontally so the list can extend into the sheet's
                  right padding; SheetBody still clips at its padding box. */}
              <div className='flex flex-col grow-1 min-width-0 min-height-0 gap-xlarge'>
                {files.length > 0 && (
                  <div className='flex flex-col gap-large'>
                    <div className='flex items-center justify-between gap-medium'>
                      <Button
                        variant='Standard'
                        size='Medium'
                        className='shrink-0'
                        isDisabled={importInProgress || batchStatus === 'importing'}
                        onClick={handleFileSelect}>
                        {translations.addFiles}
                      </Button>
                      <Button
                        variant='Utility'
                        size='Medium'
                        className='shrink-0'
                        isDisabled={importInProgress || batchStatus === 'importing'}
                        onClick={handleClearQueue}>
                        {translations.clearQueue}
                      </Button>
                    </div>
                    <div className='flex flex-col gap-large'>
                      <div className='flex items-center gap-small'>
                        <div className='grow-1 min-width-0'>
                          <TextInput
                            id='import-search'
                            size='Medium'
                            className='width-full'
                            placeholder={translations.search}
                            aria-label={translations.searchFiles}
                            value={searchFilter}
                            isDisabled={importInProgress}
                            leadingIconName='icon-regular-magnifying-glass'
                            trailingIconNode={
                              searchFilter.length > 0 ? (
                                <IconButton
                                  variant='Utility'
                                  size='Medium'
                                  isCircular
                                  icon='icon-regular-x'
                                  ariaLabel={translations.clearFileSearch}
                                  onClick={handleClearSearch}
                                />
                              ) : undefined
                            }
                            onChange={(event) => setSearchFilter(event.target.value)}
                            onBlur={handleSearchCommit}
                            onKeyDown={handleSearchKeyDown}
                          />
                        </div>
                        <div className='width-[140px] shrink-0'>
                          <Dropdown
                            size='Medium'
                            className='width-full'
                            value={typeFilter}
                            placeholder={translations.allTypes}
                            ariaLabel={translations.filterByFileType}
                            isDisabled={importInProgress}
                            onValueChange={(value) => {
                              if (isImportTypeFilter(value, supportedFileTypes)) {
                                setTypeFilter(value);
                              }
                            }}>
                            <Menu className='padding-small'>
                              <MenuItem value='all' title={translations.allTypes} />
                              {supportedFileTypes.map((fileType) => (
                                <MenuItem
                                  key={fileType}
                                  value={fileType}
                                  title={assetTypeLabels[fileType]}
                                />
                              ))}
                            </Menu>
                          </Dropdown>
                        </div>
                      </div>
                      {batchLimitExceeded && (
                        <Alert
                          className='width-full'
                          hasCloseAffordance
                          onDismiss={handleDismissBatchLimitExceeded}
                          severity='Warning'
                          variant='Feedback'>
                          {translations.batchLimitExceeded(IMPORT_LIMITS.maxBatchSize)}
                        </Alert>
                      )}
                    </div>
                  </div>
                )}

                {files.length > 0 && showStatusAlert && (
                  <ImportStatusAlert status={batchStatus} translations={translations} />
                )}

                <div
                  className='flex grow-1 flex-col min-height-0 bg-surface-100'
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={(event) => {
                    void handleDrop(event);
                  }}>
                  {files.length === 0 ? (
                    <div
                      className={clsx(
                        'flex grow-1 flex-col justify-center gap-xlarge padding-xlarge radius-medium stroke-standard [border-style:dashed] bg-surface-100 transition-colors [margin-bottom:var(--gap-xlarge)]',
                        isDragOver ? 'stroke-emphasis bg-shift-200' : 'stroke-default',
                      )}>
                      <div className='flex flex-col gap-medium'>
                        <div className='flex items-center gap-small'>
                          <Icon
                            name='icon-regular-folder'
                            size='Large'
                            className='content-muted shrink-0'
                            aria-hidden
                          />
                          <span className='text-heading-small content-emphasis'>
                            {isDragOver
                              ? translations.dropFilesHere
                              : translations.addFilesToImport}
                          </span>
                        </div>
                        <p className='text-body-medium margin-top-none content-muted'>
                          <span>{translations.supportedFilesDescription}</span>
                          <br />
                          <span>{translations.maxBatchSize(IMPORT_LIMITS.maxBatchSize)}</span>
                        </p>
                        <div className='flex gap-medium width-full'>
                          <div className='grow-1 min-width-0'>
                            <Button
                              variant='Emphasis'
                              size='Medium'
                              className='width-full'
                              onClick={handleFileSelect}>
                              {translations.browseFiles}
                            </Button>
                          </div>
                          <div className='grow-1 min-width-0'>
                            <Button
                              variant='Standard'
                              size='Medium'
                              className='width-full'
                              onClick={handleFolderSelect}>
                              {translations.browseFolder}
                            </Button>
                          </div>
                        </div>
                      </div>

                      <div className='flex flex-col gap-medium'>
                        <span className='text-label-medium content-emphasis'>
                          {translations.supportedAssetTypes}
                        </span>
                        <div className='flex flex-col gap-xxsmall'>
                          {supportedAssetTypeEntries.map(({ label, extensions }) => (
                            <span key={label} className='text-body-medium content-muted'>
                              {translations.supportedAssetType(label, extensions.join(', '))}
                            </span>
                          ))}
                        </div>
                        <span className='text-body-medium content-muted'>
                          {translations.modelsAndPluginsInStudio(
                            (chunks) => (
                              <span className='text-label-medium content-emphasis'>{chunks}</span>
                            ),
                            (chunks) =>
                              isStudioCompatible ? (
                                <Link
                                  as='button'
                                  type='button'
                                  isExternal
                                  underline='always'
                                  variant='Inline'
                                  onClick={handleOpenStudio}>
                                  {chunks}
                                </Link>
                              ) : (
                                <Link
                                  href={docs.getSettingUpStudioUrl()}
                                  underline='always'
                                  variant='Inline'>
                                  {chunks}
                                </Link>
                              ),
                          )}
                        </span>
                        <span className='text-body-medium content-muted'>
                          {translations.uploadAssetPage((chunks) => (
                            <Link
                              href={dashboard.getUploadUrl(Asset.Decal)}
                              isExternal={false}
                              underline='always'
                              variant='Inline'>
                              {chunks}
                            </Link>
                          ))}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div
                      ref={setQueueListElement}
                      className='grow-1 min-height-0 scroll-y [scrollbar-gutter:stable]'
                      style={{ marginRight: -queueScrollbarGutter }}>
                      {filteredFiles.map((file) => (
                        <ImportFileRow
                          key={file.id}
                          disabled={importInProgress}
                          file={file}
                          isUnaffordable={batchStats.unaffordableFileIds.has(file.id)}
                          onRemoveFile={removeFile}
                          translations={translations}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </SheetBody>

            {files.length > 0 && (
              <SheetActions className='flex flex-col gap-medium width-full'>
                {importInProgress && (
                  <ProgressBar
                    variant='Determinate'
                    value={Math.round(
                      (importProgress.completed / Math.max(importProgress.total, 1)) * 100,
                    )}
                    valuesLocation='None'
                    ariaLabel={translations.importProgress}
                    // ProgressBar has no size prop; its track and fill are both height-100.
                    className='width-full [&>div>div]:height-200 [&>div>div>div]:height-200'
                  />
                )}
                <div className='flex items-center gap-medium width-full'>
                  <div className='flex flex-col grow-1 gap-xxsmall min-width-0 text-body-medium'>
                    <div className='flex [flex-wrap:wrap] items-center gap-medium'>
                      {importInProgress ? (
                        <span className='content-default'>
                          {translations.uploadCompleteProgress(
                            importProgress.completed,
                            importProgress.total,
                          )}
                        </span>
                      ) : (
                        <>
                          {batchStats.ready > 0 || batchStats.completed === 0 ? (
                            <span className='content-default'>
                              {translations.readyCount(batchStats.ready)}
                            </span>
                          ) : (
                            <span className='inline-flex items-center gap-xxsmall content-emphasis'>
                              <Icon
                                name='icon-regular-circle-check'
                                size='Small'
                                className='content-system-success'
                                aria-hidden
                              />
                              <span>{translations.importedCount(batchStats.completed)}</span>
                            </span>
                          )}
                          {batchStats.importing > 0 && (
                            <span className='content-system-warning'>
                              {translations.importingCount(batchStats.importing)}
                            </span>
                          )}
                        </>
                      )}
                      {batchStats.failed > 0 && (
                        <span className='content-system-alert'>
                          {translations.failedCount(batchStats.failed)}
                        </span>
                      )}
                      {!feesLoading && batchStats.costsUnavailable ? (
                        <span className='content-system-alert'>
                          {translations.unableToVerifyUploadCosts}
                        </span>
                      ) : (
                        !feesLoading &&
                        batchStats.balanceUnavailable && (
                          <span className='content-system-warning'>
                            {translations.unableToVerifyRobuxBalance}
                          </span>
                        )
                      )}
                    </div>
                    {(footerInvalidCount > 0 || batchStats.queuedFeeTotal > 0) && (
                      <div className='flex [flex-wrap:wrap] items-center gap-medium'>
                        {footerInvalidCount > 0 && (
                          <EducationalTooltip>
                            <EducationalTooltipTrigger asChild>
                              <Link
                                as='button'
                                type='button'
                                variant='Inline'
                                underline='none'
                                className='content-system-alert text-body-medium'>
                                {translations.invalidCount(footerInvalidCount)}
                              </Link>
                            </EducationalTooltipTrigger>
                            <EducationalTooltipContent
                              position='top-center'
                              hasCloseAffordance
                              closeLabel={translations.close}
                              hasBeak>
                              <EducationalTooltipBody>
                                <EducationalTooltipDescription className='padding-top-none'>
                                  <span className={TOOLTIP_TEXT_CLASSES}>
                                    {invalidIssueLabels.map((label) => (
                                      <span key={label}>{label}</span>
                                    ))}
                                    {hasUnaffordableFiles && buyMoreRobuxLink}
                                  </span>
                                </EducationalTooltipDescription>
                              </EducationalTooltipBody>
                            </EducationalTooltipContent>
                          </EducationalTooltip>
                        )}
                        {batchStats.queuedFeeTotal > 0 && (
                          // EducationalTooltip rather than Tooltip: the hover variant renders
                          // caption text on an inverse surface and cannot host the purchase link.
                          <EducationalTooltip>
                            <EducationalTooltipTrigger asChild>
                              {uploadFeeLabel}
                            </EducationalTooltipTrigger>
                            <EducationalTooltipContent
                              position='top-center'
                              hasCloseAffordance
                              closeLabel={translations.close}
                              hasBeak>
                              <EducationalTooltipBody>
                                <EducationalTooltipDescription className='padding-top-none'>
                                  <span className={TOOLTIP_TEXT_CLASSES}>
                                    {uploadFeeDetails}
                                    {hasUnaffordableFiles && buyMoreRobuxLink}
                                  </span>
                                </EducationalTooltipDescription>
                              </EducationalTooltipBody>
                            </EducationalTooltipContent>
                          </EducationalTooltip>
                        )}
                      </div>
                    )}
                  </div>

                  {(batchStatus === 'importing' || !showStatusAlert) &&
                    (batchStatus !== 'importing' &&
                    batchStats.ready === 0 &&
                    batchStats.retryableFailed > 0 ? (
                      <Button
                        variant='Emphasis'
                        size='Medium'
                        className='shrink-0 min-width-fit text-no-wrap'
                        onClick={retryFailed}>
                        {translations.retryAll}
                      </Button>
                    ) : (batchStatus === 'ready' || batchStatus === 'has_invalid') &&
                      batchStats.costsUnavailable &&
                      !feesLoading ? (
                      <Button
                        variant='Standard'
                        size='Medium'
                        className='shrink-0 min-width-fit text-no-wrap'
                        onClick={retryCostCheck}>
                        {translations.retryCostCheck}
                      </Button>
                    ) : (batchStatus === 'ready' || batchStatus === 'has_invalid') &&
                      batchStats.unaffordableFileIds.size > 0 &&
                      batchStats.importable === 0 &&
                      !feesLoading ? (
                      <Button
                        variant='Standard'
                        size='Medium'
                        className='shrink-0 min-width-fit text-no-wrap'
                        onClick={retryCostCheck}>
                        {translations.retryCostCheck}
                      </Button>
                    ) : batchStatus === 'ready' || batchStatus === 'has_invalid' ? (
                      <Button
                        variant='Emphasis'
                        size='Medium'
                        className='shrink-0 min-width-fit text-no-wrap'
                        isDisabled={batchStats.importable === 0 || importInProgress || feesLoading}
                        isLoading={feesLoading}
                        onClick={() => {
                          void startImport();
                        }}>
                        {translations.importAssetCount(batchStats.importable)}
                      </Button>
                    ) : batchStatus === 'importing' ? (
                      <Button
                        variant='Emphasis'
                        size='Medium'
                        className='shrink-0 min-width-fit text-no-wrap'
                        isDisabled={stoppingImport}
                        onClick={stopImport}>
                        {stoppingImport ? (
                          <span className='flex items-center gap-small'>
                            <ProgressCircle
                              variant='Indeterminate'
                              size='Small'
                              ariaLabel={translations.stoppingImport}
                              aria-hidden
                            />
                            <span>{translations.stoppingImport}</span>
                          </span>
                        ) : (
                          translations.stopImport
                        )}
                      </Button>
                    ) : !showStatusAlert && batchStats.retryableFailed > 0 ? (
                      <Button
                        variant='Emphasis'
                        size='Medium'
                        className='shrink-0 min-width-fit text-no-wrap'
                        onClick={retryFailed}>
                        {translations.retryFailed}
                      </Button>
                    ) : !showStatusAlert &&
                      batchStats.unaffordableFileIds.size > 0 &&
                      !feesLoading ? (
                      <Button
                        variant='Standard'
                        size='Medium'
                        className='shrink-0 min-width-fit text-no-wrap'
                        onClick={retryCostCheck}>
                        {translations.retryCostCheck}
                      </Button>
                    ) : !showStatusAlert && batchStats.importable > 0 ? (
                      <Button
                        variant='Emphasis'
                        size='Medium'
                        className='shrink-0 min-width-fit text-no-wrap'
                        isDisabled={importInProgress || feesLoading}
                        isLoading={feesLoading}
                        onClick={() => {
                          void startImport();
                        }}>
                        {translations.importAssetCount(batchStats.importable)}
                      </Button>
                    ) : null)}
                </div>
              </SheetActions>
            )}
          </SheetContent>
        )}
      </SheetRoot>

      <div style={{ display: 'contents' }}>{studioDialog}</div>

      <ImportCostConfirmation
        open={showConfirmation}
        totalCost={batchStats.totalCost}
        translations={translations}
        videoCount={videoCount}
        onCancel={handleCancelCostConfirmation}
        onConfirm={handleConfirmCostConfirmation}
      />
    </>
  );
};

export default ImportQueue;
