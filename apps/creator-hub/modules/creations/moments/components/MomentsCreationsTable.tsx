import type { ChangeEvent, FC, FocusEvent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { resolveUrl } from '@rbx/env-utils';
import {
  Button,
  clsx,
  IconButton,
  ProgressCircle,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TablePagination,
  TableRow,
  TextInput,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentPage } from '@modules/monetization-shared/table-v1/useCurrentPage';
import { useTablePagination } from '@modules/monetization-shared/table-v1/useTablePagination';
import useCreationsGridContainerStyles from '../../home/containers/CreationsGridContainer.styles';
import { MAX_MOMENT_DESCRIPTION_LENGTH } from '../constants/momentConstants';
import {
  DEFAULT_MOMENTS_TABLE_ROWS_PER_PAGE,
  MOMENTS_LIST_PAGE_SIZE,
  MOMENTS_TABLE_ROWS_PER_PAGE_OPTIONS,
} from '../constants/momentsCreationsConstants';
import {
  MOMENT_STATUS_DOT_CLASS,
  REMOVED_MOMENT_STATUS_DOT_CLASS,
} from '../constants/momentStatusDotStyles';
import { useMomentsStatusFilter } from '../hooks/useMomentsStatusFilter';
import useMomentsUploadLanguageSelectEnabled from '../hooks/useMomentsUploadLanguageSelectEnabled';
import type {
  MomentCreation,
  MomentCreationStatusFilterTab,
  RemovedMomentViolationState,
} from '../types/MomentCreation';
import { MomentCreationStatus } from '../types/MomentCreation';
import { formatMomentModifiedAt } from '../utils/momentsDateUtils';
import { getMomentRowKey } from '../utils/momentsIdentityUtils';
import type { MomentMetadataUpdate } from '../utils/momentsLocalDraftStorage';
import {
  FALLBACK_ABUSE_TYPE_LABEL_KEY,
  getRemovedMomentViolationState,
  getViolationDetailsUrl,
  isAbuseTypeLabelKey,
} from '../utils/momentsModerationUtils';
import { formatMomentContentLanguage } from '../utils/momentsUploadLocaleUtils';
import MomentShareLinkButton from './MomentShareLinkButton';
import MomentStatusIndicator from './MomentStatusIndicator';
import MomentVideoThumbnail from './MomentVideoThumbnail';

const MOMENTS_TABLE_ROWS_PER_PAGE_OPTIONS_MUTABLE = [...MOMENTS_TABLE_ROWS_PER_PAGE_OPTIONS];

const MOMENT_STATUS_LABEL_KEYS: Record<
  Exclude<MomentCreationStatus, typeof MomentCreationStatus.REMOVED>,
  string
> = {
  [MomentCreationStatus.ACTIVE]: 'MomentsTable.Pills.Active',
  [MomentCreationStatus.PENDING]: 'MomentsTable.Pills.Pending',
  [MomentCreationStatus.DRAFT]: 'MomentsTable.Pills.Draft',
};

/** Removed tab rows are labeled by their violation state instead of their moment status. */
const REMOVED_MOMENT_STATUS_LABEL_KEYS: Record<RemovedMomentViolationState, string> = {
  VIOLATION_STATE_INITIATED: 'MomentsTable.Status.Removed',
  VIOLATION_STATE_APPEAL_ACTIVE: 'MomentsTable.Status.AppealReceived',
  VIOLATION_STATE_APPEAL_ACCEPTED: 'MomentsTable.Status.AppealAccepted',
  VIOLATION_STATE_APPEAL_DENIED: 'MomentsTable.Status.AppealDenied',
};

const EMPTY_FILTER_MESSAGE_KEYS: Record<MomentCreationStatusFilterTab, string> = {
  [MomentCreationStatus.ACTIVE]: 'MomentsTable.NoActiveMoments',
  [MomentCreationStatus.DRAFT]: 'MomentsTable.NoDraftMoments',
  [MomentCreationStatus.REMOVED]: 'MomentsTable.NoRemovedMoments',
};

type MomentDescriptionFieldProps = {
  moment: MomentCreation;
  disabled: boolean;
  onBlur: (moment: MomentCreation, event: FocusEvent<HTMLInputElement>) => void;
};

const MomentDescriptionField: FC<MomentDescriptionFieldProps> = ({ moment, disabled, onBlur }) => {
  const { translate } = useTranslation();
  const momentKey = getMomentRowKey(moment);
  const [description, setDescription] = useState(moment.description);
  const isDescriptionAtMaxLength = description.length >= MAX_MOMENT_DESCRIPTION_LENGTH;

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setDescription(event.target.value);
  }, []);

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      onBlur(moment, event);
    },
    [moment, onBlur],
  );

  return (
    <div className='flex width-full flex-col gap-y-xsmall'>
      <TextInput
        id={`moment-description-${momentKey}`}
        aria-label={translate(
          'MomentsTable.Header.Description' /* TranslationNamespace.Creations */,
        )}
        value={description}
        isDisabled={disabled}
        maxLength={MAX_MOMENT_DESCRIPTION_LENGTH}
        placeholder={translate(
          'MomentsTable.Placeholders.Description' /* TranslationNamespace.Creations */,
        )}
        size='Small'
        onBlur={handleBlur}
        onChange={handleChange}
      />
      <span
        aria-live='polite'
        className={
          isDescriptionAtMaxLength
            ? 'text-body-small content-system-alert text-align-x-right'
            : 'text-body-small content-muted text-align-x-right'
        }
        data-testid={`moment-description-char-count-${momentKey}`}>
        {`${description.length}/${MAX_MOMENT_DESCRIPTION_LENGTH}`}
      </span>
    </div>
  );
};

type MomentTableRowProps = {
  moment: MomentCreation;
  editLabel: string;
  publishingDraftId: string | null;
  isPublishDisabled: boolean;
  showMomentDetailColumns: boolean;
  showContentLanguageColumn: boolean;
  showModerationColumns: boolean;
  moreDetailsLabel: string;
  reportAppealsUrl: string;
  onEditMoment: (moment: MomentCreation) => void;
  onDescriptionBlur: (moment: MomentCreation, event: FocusEvent<HTMLInputElement>) => void;
  onPublishMoment?: (draftId: string) => void;
};

const MomentTableRow: FC<MomentTableRowProps> = ({
  moment,
  editLabel,
  publishingDraftId,
  isPublishDisabled,
  showMomentDetailColumns,
  showContentLanguageColumn,
  showModerationColumns,
  moreDetailsLabel,
  reportAppealsUrl,
  onEditMoment,
  onDescriptionBlur,
  onPublishMoment,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();
  const momentKey = getMomentRowKey(moment);
  const isDraft = moment.status === MomentCreationStatus.DRAFT;
  const moderation = moment.status === MomentCreationStatus.REMOVED ? moment.moderation : undefined;
  const isPublishing = publishingDraftId != null && publishingDraftId === momentKey;

  const handleEdit = useCallback(() => {
    onEditMoment(moment);
  }, [moment, onEditMoment]);

  const handlePublish = useCallback(() => {
    if (moment.status !== MomentCreationStatus.DRAFT) {
      return;
    }

    onPublishMoment?.(moment.draftId);
  }, [moment, onPublishMoment]);

  // Translated here (not in a child) because the table loads the `NotApproved` namespace.
  const moderationReason = useMemo(() => {
    if (!showModerationColumns) {
      return null;
    }

    const abuseTypeLabelKeys = (moderation?.abuseTypeLabelKeys ?? []).filter(isAbuseTypeLabelKey);
    return (abuseTypeLabelKeys.length > 0 ? abuseTypeLabelKeys : [FALLBACK_ABUSE_TYPE_LABEL_KEY])
      .map((labelKey) => translateWithNamespace(TranslationNamespace.NotApproved, labelKey))
      .join(', ');
  }, [moderation, showModerationColumns, translateWithNamespace]);

  const violationDetailsUrl =
    moderation != null ? getViolationDetailsUrl(reportAppealsUrl, moderation.violationUid) : null;

  const violationState = getRemovedMomentViolationState(moderation?.state);
  const statusLabelKey =
    moment.status === MomentCreationStatus.REMOVED
      ? REMOVED_MOMENT_STATUS_LABEL_KEYS[violationState]
      : MOMENT_STATUS_LABEL_KEYS[moment.status];
  const dotClassName =
    moment.status === MomentCreationStatus.REMOVED
      ? REMOVED_MOMENT_STATUS_DOT_CLASS[violationState]
      : MOMENT_STATUS_DOT_CLASS[moment.status];

  const statusCell = (
    <TableCell>
      <MomentStatusIndicator
        label={translate(statusLabelKey /* TranslationNamespace.Creations */)}
        dotClassName={dotClassName}
      />
    </TableCell>
  );

  return (
    <TableRow isHoverable data-testid={`moment-row-${momentKey}`}>
      <TableCell>
        <MomentVideoThumbnail moment={moment} />
      </TableCell>
      {showMomentDetailColumns ? (
        <>
          <TableCell>{moment.experienceName}</TableCell>
          <TableCell>
            {moment.status === MomentCreationStatus.ACTIVE ? (
              <span data-testid={`moment-description-${momentKey}`}>
                {moment.description || '-'}
              </span>
            ) : (
              <MomentDescriptionField
                key={`moment-description-${momentKey}-${moment.modifiedAt}`}
                moment={moment}
                disabled={isPublishing}
                onBlur={onDescriptionBlur}
              />
            )}
          </TableCell>
        </>
      ) : null}
      {showContentLanguageColumn ? (
        <TableCell>
          <span data-testid={`moment-content-language-${momentKey}`}>
            {formatMomentContentLanguage(moment.locale)}
          </span>
        </TableCell>
      ) : null}
      {showModerationColumns ? (
        <>
          <TableCell>
            <span data-testid={`moment-description-${momentKey}`}>{moment.description || '-'}</span>
          </TableCell>
          <TableCell>
            <span data-testid={`moment-upload-time-${momentKey}`}>
              {moderation?.uploadedAt != null
                ? formatMomentModifiedAt(moderation.uploadedAt, locale ?? Locale.English) || '-'
                : '-'}
            </span>
          </TableCell>
          <TableCell>
            <span data-testid={`moment-moderation-reason-${momentKey}`}>{moderationReason}</span>
          </TableCell>
          {statusCell}
          <TableCell align='end'>
            {violationDetailsUrl != null ? (
              <Tooltip position='top-center' title={moreDetailsLabel}>
                <TooltipTrigger asChild>
                  <IconButton
                    as='a'
                    href={violationDetailsUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    ariaLabel={moreDetailsLabel}
                    icon='icon-regular-arrow-up-right-from-square'
                    size='Small'
                    variant='Utility'
                    data-testid={`moment-violation-details-${momentKey}`}
                  />
                </TooltipTrigger>
              </Tooltip>
            ) : null}
          </TableCell>
        </>
      ) : (
        <>
          {statusCell}
          <TableCell align='end'>
            <div className='inline-flex items-center gap-xsmall'>
              <MomentShareLinkButton moment={moment} />
              <Tooltip position='top-center' title={editLabel}>
                <TooltipTrigger asChild>
                  <IconButton
                    ariaLabel={editLabel}
                    icon='icon-regular-pencil'
                    size='Small'
                    type='button'
                    variant='Utility'
                    onClick={handleEdit}
                  />
                </TooltipTrigger>
              </Tooltip>
              {isDraft && moment.hasLocalVideo === true && onPublishMoment ? (
                <Button
                  size='Small'
                  type='button'
                  variant='Standard'
                  isDisabled={isPublishDisabled || publishingDraftId != null}
                  onClick={handlePublish}>
                  {translate('Action.Publish' /* TranslationNamespace.Creations */)}
                </Button>
              ) : null}
            </div>
          </TableCell>
        </>
      )}
    </TableRow>
  );
};

type MomentsCreationsTableProps = {
  moments: MomentCreation[];
  onEditMoment: (moment: MomentCreation) => void;
  onMomentMetadataChange: (moment: MomentCreation, updates: MomentMetadataUpdate) => void;
  onPublishMoment?: (draftId: string) => void;
  publishingDraftId?: string | null;
  isPublishDisabled?: boolean;
  /** True while server pages are still loading in the background. */
  isLoadingMoreMoments?: boolean;
  hasNextPage?: boolean;
  fetchNextPage?: () => void;
  serverPageSize?: number;
};

const MomentsCreationsTable: FC<MomentsCreationsTableProps> = ({
  moments,
  onEditMoment,
  onMomentMetadataChange,
  onPublishMoment,
  publishingDraftId = null,
  isPublishDisabled = false,
  isLoadingMoreMoments = false,
  hasNextPage = false,
  fetchNextPage,
  serverPageSize = MOMENTS_LIST_PAGE_SIZE,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const {
    classes: { gridContainer, createButtonContainer },
  } = useCreationsGridContainerStyles();
  const { statusTab } = useMomentsStatusFilter();
  const isContentLanguageEnabled = useMomentsUploadLanguageSelectEnabled();

  const isActiveTab = statusTab === MomentCreationStatus.ACTIVE;
  const showModerationColumns = statusTab === MomentCreationStatus.REMOVED;
  // Violations carry no moment metadata, so the Removed tab omits these columns.
  const showMomentDetailColumns = !showModerationColumns;
  const showContentLanguageColumn = isContentLanguageEnabled && !showModerationColumns;

  const filteredMoments = useMemo(() => {
    if (statusTab === MomentCreationStatus.DRAFT) {
      // Drafts are local-only; pending rows are in-flight publishes still tracked locally.
      return moments.filter(
        (moment) =>
          moment.status === MomentCreationStatus.DRAFT ||
          moment.status === MomentCreationStatus.PENDING,
      );
    }

    // Active rows come from server `items`; Removed rows come from the user's violations.
    return moments.filter((moment) => moment.status === statusTab);
  }, [moments, statusTab]);

  const { page, rowsPerPage, onPageChange, onRowsPerPageChange } = useTablePagination({
    count: filteredMoments.length,
    initialRowsPerPage: DEFAULT_MOMENTS_TABLE_ROWS_PER_PAGE,
    resetKey: statusTab,
  });

  const { currentPage: paginatedMoments } = useCurrentPage(filteredMoments, {
    page,
    rowsPerPage,
    hasNextPage: isActiveTab ? hasNextPage : false,
    fetchNextPage: isActiveTab ? fetchNextPage : undefined,
    fetchLimit: serverPageSize,
  });

  const handleDescriptionBlur = useCallback(
    (moment: MomentCreation, event: FocusEvent<HTMLInputElement>) => {
      const description = event.target.value;
      if (description === moment.description) {
        return;
      }

      onMomentMetadataChange(moment, { description });
    },
    [onMomentMetadataChange],
  );

  const handleFoundationPageChange = useCallback(
    (nextPage: number) => {
      onPageChange(undefined, nextPage);
    },
    [onPageChange],
  );

  const editLabel = translate('Action.Edit' /* TranslationNamespace.Controls */);
  const moreDetailsLabel = translateWithNamespace(
    TranslationNamespace.OAuth,
    'Label.OAuthMoreDetails',
  );
  const reportAppealsUrl = resolveUrl(
    'reportAppealsUrl',
    process.env.targetEnvironment,
    process.env.buildTarget,
  );
  const statusHeaderCell = (
    <TableHeaderCell>
      {translate('MomentsTable.Header.Status' /* TranslationNamespace.Creations */)}
    </TableHeaderCell>
  );
  // Thumbnail, status and actions always; Description, Upload Time and Reason only on the
  // Removed tab (read-only, from the violation evidence).
  const tableColumnCount =
    3 +
    (showMomentDetailColumns ? 2 : 0) +
    (showContentLanguageColumn ? 1 : 0) +
    (showModerationColumns ? 3 : 0);

  return (
    <div className={gridContainer}>
      <div
        className={clsx(createButtonContainer, 'flex flex-col gap-xlarge width-full self-stretch')}>
        <div className='flex flex-col gap-y-medium width-full'>
          <Table className='width-full' variant='Framed'>
            <TableHeader>
              <TableRow>
                <TableHeaderCell>
                  {translate('MomentsTable.Header.Moments' /* TranslationNamespace.Creations */)}
                </TableHeaderCell>
                {showMomentDetailColumns ? (
                  <>
                    <TableHeaderCell>
                      {translate(
                        'MomentsTable.Header.ExperienceName' /* TranslationNamespace.Creations */,
                      )}
                    </TableHeaderCell>
                    <TableHeaderCell>
                      {translate(
                        'MomentsTable.Header.Description' /* TranslationNamespace.Creations */,
                      )}
                    </TableHeaderCell>
                  </>
                ) : null}
                {showContentLanguageColumn ? (
                  <TableHeaderCell>
                    {translate(
                      'CreateMomentModal.LanguageInput.Label' /* TranslationNamespace.Creations */,
                    )}
                  </TableHeaderCell>
                ) : null}
                {showModerationColumns ? (
                  <>
                    <TableHeaderCell>
                      {translate(
                        'MomentsTable.Header.Description' /* TranslationNamespace.Creations */,
                      )}
                    </TableHeaderCell>
                    <TableHeaderCell>
                      {translateWithNamespace(
                        TranslationNamespace.AppealsPortal,
                        'Label.UploadTime',
                      )}
                    </TableHeaderCell>
                    <TableHeaderCell>
                      {translate('TableHeader.Reason' /* TranslationNamespace.Creations */)}
                    </TableHeaderCell>
                    {statusHeaderCell}
                    <TableHeaderCell align='end'> </TableHeaderCell>
                  </>
                ) : (
                  <>
                    {statusHeaderCell}
                    <TableHeaderCell align='end'> </TableHeaderCell>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMoments.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={tableColumnCount}
                    align='center'
                    className='padding-y-xxlarge'>
                    {/* Removed rows come from violations, not the paged moments list. */}
                    {isLoadingMoreMoments && statusTab !== MomentCreationStatus.REMOVED ? (
                      <ProgressCircle
                        ariaLabel={translate('Label.Loading')}
                        size='Medium'
                        variant='Indeterminate'
                      />
                    ) : (
                      <span
                        className='text-body-medium content-muted block padding-y-xxlarge'
                        data-testid='moments-table-empty-filter-message'>
                        {translate(
                          EMPTY_FILTER_MESSAGE_KEYS[statusTab] /* TranslationNamespace.Creations */,
                        )}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedMoments.map((moment) => (
                  <MomentTableRow
                    key={getMomentRowKey(moment)}
                    moment={moment}
                    editLabel={editLabel}
                    publishingDraftId={publishingDraftId}
                    isPublishDisabled={isPublishDisabled}
                    showMomentDetailColumns={showMomentDetailColumns}
                    showContentLanguageColumn={showContentLanguageColumn}
                    showModerationColumns={showModerationColumns}
                    moreDetailsLabel={moreDetailsLabel}
                    reportAppealsUrl={reportAppealsUrl}
                    onEditMoment={onEditMoment}
                    onDescriptionBlur={handleDescriptionBlur}
                    onPublishMoment={onPublishMoment}
                  />
                ))
              )}
            </TableBody>
          </Table>
          {filteredMoments.length > 0 ? (
            <TablePagination
              paginationAriaLabel='Pagination' // TODO: fix me!
              page={page}
              rowsPerPage={rowsPerPage}
              totalRows={filteredMoments.length}
              rowsPerPageOptions={MOMENTS_TABLE_ROWS_PER_PAGE_OPTIONS_MUTABLE}
              onPageChange={handleFoundationPageChange}
              onRowsPerPageChange={onRowsPerPageChange}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default withTranslation(MomentsCreationsTable, [
  TranslationNamespace.Creations,
  TranslationNamespace.Controls,
  TranslationNamespace.NotApproved,
  TranslationNamespace.AppealsPortal,
  TranslationNamespace.OAuth,
]);
