import { useCallback, useRef, useState, type MouseEvent } from 'react';
import NextLink from 'next/link';
import {
  onlineManager,
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { UserRoleEnum } from '@rbx/client-rights/v1';
import { StatusCodes } from '@rbx/core';
import { HubMeta } from '@rbx/creator-hub-history';
import {
  Button,
  Chip,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  TextArea,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import {
  Locale,
  useLocalization,
  useTranslation,
  withTranslation,
  type TTranslationKey,
} from '@rbx/intl';
import makeTPendingTranslation from '@modules/analytics-translations/tPendingTranslation';
import {
  brandPretranslatedText,
  translationKey,
} from '@modules/analytics-translations/wrapperFunctions';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import { useCurrentAccountContext } from '../../components/AccountProvider';
import IpLoadError from '../../components/error/IpLoadError';
import useIpSnackbar from '../../hooks/useIpSnackbar';
import { IPH_AGREEMENT_DETAILS_HREF } from '../urls';
import {
  ApprovalNoteModerationError,
  getApprovalNoteModerationError,
} from './approvalNoteModeration';
import ApprovalThumbnail, {
  ApprovalArtworkPreview,
  ApprovalReviewArtwork,
} from './ApprovalThumbnail';
import {
  listAllIphApprovals,
  liveIphApprovalsSource,
  normalizeIphApproval,
  type ApprovalDecision,
  type ApprovalStatus,
  type IphApprovalsSource,
} from './iphApprovals';
import styles from './IphApprovalsContainer.module.css';

const approvalsNamespace = TranslationNamespace.AgreementsManager;
const pendingCopyOptions = { fallbackToEnglishWhenMissing: true };
const MAX_REJECTION_REASON_LENGTH = 100;
// Keep the visible page and any open sheet below Marketplace's 30-item ST1 lookup limit.
const APPROVALS_PAGE_SIZE = 20;

const statusColors: Record<ApprovalStatus, string> = {
  Pending: 'bg-system-warning',
  Approved: 'bg-system-success',
  Rejected: 'bg-system-alert',
  Cancelled: 'bg-shift-400',
  Invalid: 'bg-shift-400',
};

const filters = ['All', 'Pending', 'Approved', 'Rejected'] as const;
type ApprovalFilter = (typeof filters)[number];

const useApprovalCopy = () => {
  const { ready, translateWithNamespace } = useTranslation();
  const tPendingTranslation = makeTPendingTranslation({
    ready,
    translate: ({ key }, args) =>
      brandPretranslatedText(
        translateWithNamespace(
          approvalsNamespace,
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- pending keys are not in the generated registry until they are published.
          key as TTranslationKey<typeof approvalsNamespace>,
          args,
        ),
      ),
  });
  return { tPendingTranslation, translateWithNamespace };
};

const StatusLabel = ({ status, label }: { status: ApprovalStatus; label: string }) => (
  <span className={styles.statusBadge}>
    <span aria-hidden='true' className={`${styles.statusDot} ${statusColors[status]}`} />
    <span>{label}</span>
  </span>
);

const normalizeApprovals = (rows: Awaited<ReturnType<typeof listAllIphApprovals>>) =>
  rows.map(normalizeIphApproval);

const isAccessDenied = (error: unknown) => {
  const status = getResponseFromError(error)?.status;
  return status === StatusCodes.UNAUTHORIZED || status === StatusCodes.FORBIDDEN;
};

const requireOnline = () => {
  if (!onlineManager.isOnline() || (typeof window !== 'undefined' && !navigator.onLine)) {
    throw new Error('Cannot send an approval decision while offline');
  }
};

const IphApprovals = ({
  accountId,
  canDecide,
  source = liveIphApprovalsSource,
}: {
  accountId: string;
  canDecide: boolean;
  source?: IphApprovalsSource;
}) => {
  const { tPendingTranslation, translateWithNamespace } = useApprovalCopy();
  const { locale } = useLocalization();
  const { enqueueSuccessSnackbar } = useIpSnackbar();
  const queryClient = useQueryClient();
  const queryKey = ['ip-holder-approvals', accountId] as const;
  const approvalsQuery = queryOptions({
    queryKey,
    queryFn: async ({ signal }) => {
      const rows = await listAllIphApprovals(source, accountId, signal);
      const previous =
        queryClient.getQueryData<Awaited<ReturnType<typeof listAllIphApprovals>>>(queryKey);
      // Reusing an approval ID cannot move a terminal decision back to Pending.
      // Preserve an acknowledged decision if a refetch briefly reads an older replica.
      const terminal = new Map(
        previous
          ?.filter(
            ({ status }) =>
              status === 'Approved' || status === 'Rejected' || status === 'Cancelled',
          )
          .map((row) => [row.id, row]),
      );
      return rows.map((row) => (row.status === 'Pending' ? (terminal.get(row.id) ?? row) : row));
    },
    select: normalizeApprovals,
  });
  const { data: approvals, dataUpdatedAt, isPending, isError, error } = useQuery(approvalsQuery);
  const [selectedId, setSelectedId] = useState<string>();
  const [isRejectionOpen, setIsRejectionOpen] = useState(false);
  const {
    control,
    handleSubmit,
    register,
    reset: resetRejectionForm,
    setFocus,
  } = useForm({ defaultValues: { reason: '' } });
  const rejectionReason = useWatch({ control, name: 'reason' });
  const [unauthorizedDecision, setUnauthorizedDecision] = useState<{
    error: unknown;
    listUpdatedAt: number;
  }>();
  const [filter, setFilter] = useState<ApprovalFilter>('All');
  const [requestedPage, setPage] = useState(0);
  const reviewTrigger = useRef<HTMLButtonElement>(null);
  const filterGroup = useRef<HTMLFieldSetElement>(null);
  const unconfirmedDecisions = useRef(new Set<string>());
  const accessError = isAccessDenied(error)
    ? error
    : unauthorizedDecision?.listUpdatedAt === dataUpdatedAt
      ? unauthorizedDecision.error
      : undefined;
  // Hide cached details in the denial render, and don't reopen the selection when access returns.
  if (accessError && selectedId !== undefined) {
    setSelectedId(undefined);
  }
  const selected = accessError ? undefined : approvals?.find(({ id }) => id === selectedId);
  const filteredApprovals =
    approvals?.filter(({ status }) => filter === 'All' || status === filter) ?? [];
  const lastPage = Math.max(0, Math.ceil(filteredApprovals.length / APPROVALS_PAGE_SIZE) - 1);
  const page = Math.min(requestedPage, lastPage);
  if (page !== requestedPage) {
    setPage(page);
  }
  const firstRow = page * APPROVALS_PAGE_SIZE;
  const displayedApprovals = filteredApprovals.slice(firstRow, firstRow + APPROVALS_PAGE_SIZE);
  const visibleApprovals = accessError
    ? []
    : selected
      ? [...displayedApprovals, selected]
      : displayedApprovals;
  const agreements = [
    ...new Map(
      visibleApprovals.flatMap(({ agreementId, targetAccountId }) =>
        agreementId ? ([[agreementId, targetAccountId]] as const) : [],
      ),
    ),
  ];
  const agreementDetails = useQueries({
    queries: agreements.map(([agreementId, targetAccountId]) => ({
      queryKey: ['ip-holder-approval-agreement', accountId, agreementId, targetAccountId],
      queryFn: () => source.getAgreement(accountId, agreementId, targetAccountId),
      staleTime: 5 * 60 * 1000,
    })),
  });
  const collectibleIds = [
    ...new Set(
      visibleApprovals.flatMap(({ artwork, itemKind, itemId }) =>
        !artwork && itemKind === 'Collectible' && itemId ? [itemId] : [],
      ),
    ),
  ].sort();
  const { data: artworkByCollectible } = useQuery({
    queryKey: ['ip-holder-approval-artwork', accountId, collectibleIds],
    queryFn: () => source.getCollectibleArtwork(collectibleIds),
    enabled: collectibleIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });
  const detailsByAgreement = new Map(
    agreements.map(([id], index) => [id, agreementDetails[index]?.data]),
  );
  const selectedDetails = selected?.agreementId
    ? detailsByAgreement.get(selected.agreementId)
    : undefined;
  const artworkFor = ({ artwork, itemKind, itemId }: ReturnType<typeof normalizeIphApproval>) =>
    artwork ??
    (itemKind === 'Collectible' && itemId ? artworkByCollectible?.get(itemId) : undefined);
  const selectedArtwork = selected ? artworkFor(selected) : undefined;
  const canDecideSelected = canDecide && selected?.canReview === true && !isError;
  const isRejecting = canDecideSelected && isRejectionOpen;
  // A refresh can remove the dialog's actions while the sheet stays open.
  if (!canDecideSelected && isRejectionOpen) {
    setIsRejectionOpen(false);
  }
  const {
    mutate: processDecision,
    reset: resetDecision,
    isPending: isSaving,
    isError: decisionFailed,
    error: mutationFailure,
  } = useMutation({
    mutationFn: async ({
      approvalId,
      decision,
    }: {
      approvalId: string;
      decision: ApprovalDecision;
    }) => {
      requireOnline();
      if (unconfirmedDecisions.current.has(approvalId)) {
        // A transport failure can mean the server saved the decision but the response was lost.
        // Start a read after that attempt before sending another write.
        await queryClient.cancelQueries({ queryKey, exact: true });
        const rows = await queryClient.fetchQuery({
          ...approvalsQuery,
          staleTime: 0,
          networkMode: 'always',
          retry: false,
        });
        const row = rows.find(({ id }) => id === approvalId);
        if (!row || !normalizeIphApproval(row).canReview) {
          return false;
        }
        requireOnline();
      }
      try {
        await source.decide(accountId, approvalId, decision);
        unconfirmedDecisions.current.delete(approvalId);
        return true;
      } catch (decisionError) {
        // Generated clients can use a separate copy of the shared FetchError class.
        if (decisionError instanceof Error && decisionError.name === 'FetchError') {
          unconfirmedDecisions.current.add(approvalId);
        }
        if (getResponseFromError(decisionError)?.status === StatusCodes.UNAUTHORIZED) {
          setUnauthorizedDecision({
            error: decisionError,
            listUpdatedAt: queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0,
          });
          setSelectedId(undefined);
          setIsRejectionOpen(false);
        }
        if (isAccessDenied(decisionError)) {
          // A 403 on the Editor-only write doesn't necessarily deny Viewer access to the list.
          void queryClient.invalidateQueries({ queryKey, exact: true });
        }
        if (decision.action === 'Reject') {
          const moderationError = await getApprovalNoteModerationError(decisionError);
          if (moderationError) {
            unconfirmedDecisions.current.delete(approvalId);
            throw moderationError;
          }
        }
        throw decisionError;
      }
    },
    networkMode: 'always',
    retry: false,
    onError: (mutationError) => {
      if (
        mutationError instanceof ApprovalNoteModerationError &&
        mutationError.failure.kind === 'blocked'
      ) {
        setFocus('reason');
      }
    },
    onSuccess: async (submitted, { approvalId, decision }) => {
      if (!submitted) {
        return;
      }
      // The decision endpoint returns no row. Keep the acknowledged action visible while the
      // list refreshes, and never turn a refresh failure into a failed decision.
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData<Awaited<ReturnType<typeof listAllIphApprovals>>>(
        queryKey,
        (current) =>
          current?.map((row) =>
            row.id === approvalId && row.status === 'Pending'
              ? {
                  ...row,
                  status: decision.action === 'Approve' ? 'Approved' : 'Rejected',
                  // A repeated rejection can succeed without storing this editor's note.
                  decisionNote: undefined,
                }
              : row,
          ),
      );
      setIsRejectionOpen(false);
      setSelectedId(undefined);
      if (decision.action === 'Approve') {
        enqueueSuccessSnackbar(
          'Message.ContentApprovalApproved',
          undefined,
          tPendingTranslation(
            'Submission approved.',
            'Success notification shown after the IP holder approves a content submission.',
            translationKey(
              'Message.ContentApprovalApproved',
              TranslationNamespace.AgreementsManager,
            ),
            undefined,
            pendingCopyOptions,
          ),
        );
      } else {
        enqueueSuccessSnackbar(
          'Message.ContentApprovalRejected',
          undefined,
          tPendingTranslation(
            'Submission rejected.',
            'Success notification shown after the IP holder rejects a content submission.',
            translationKey(
              'Message.ContentApprovalRejected',
              TranslationNamespace.AgreementsManager,
            ),
            undefined,
            pendingCopyOptions,
          ),
        );
      }
      void queryClient.invalidateQueries({ queryKey, exact: true });
    },
  });

  const onOpenChange = useCallback(
    (open: boolean) => {
      if (!open && !isSaving && !isRejecting) {
        resetDecision();
        setSelectedId(undefined);
      }
    },
    [isSaving, isRejecting, resetDecision],
  );
  const reviewApproval = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      resetDecision();
      reviewTrigger.current = event.currentTarget;
      setSelectedId(event.currentTarget.dataset.approvalId);
    },
    [resetDecision],
  );
  const restoreFocus = useCallback((event: Event) => {
    event.preventDefault();
    const target = reviewTrigger.current?.isConnected
      ? reviewTrigger.current
      : filterGroup.current?.querySelector<HTMLButtonElement>(
          '[aria-pressed="true"], [aria-checked="true"]',
        );
    target?.focus();
  }, []);
  const decide = (decision: ApprovalDecision) => {
    if (selected && canDecideSelected && !isSaving) {
      processDecision({ approvalId: selected.id, decision });
    }
  };
  const approve = () => decide({ action: 'Approve' });
  const openRejection = () => {
    resetDecision();
    resetRejectionForm();
    setIsRejectionOpen(true);
  };
  const dismissRejection = () => {
    if (!isSaving) {
      resetDecision();
      setIsRejectionOpen(false);
    }
  };
  const submitRejection = handleSubmit(({ reason: draft }) => {
    const reason = draft.trim();
    if (reason && reason.length <= MAX_REJECTION_REASON_LENGTH) {
      decide({ action: 'Reject', reason });
    }
  });
  const moderationFailure =
    mutationFailure instanceof ApprovalNoteModerationError ? mutationFailure.failure : undefined;
  const noteBlocked = moderationFailure?.kind === 'blocked';
  const closeLabel = translateWithNamespace(TranslationNamespace.Controls, 'Action.Close');
  const title = tPendingTranslation(
    'Approvals',
    'Title of the IP holder approvals page.',
    translationKey('Heading.ContentApprovals', TranslationNamespace.AgreementsManager),
    undefined,
    pendingCopyOptions,
  );
  const statusLabels = {
    Pending: tPendingTranslation(
      'Needs Review',
      'Status shown for a content submission that has not been approved or rejected yet.',
      translationKey('Label.ContentApprovalNeedsReview', TranslationNamespace.AgreementsManager),
      undefined,
      pendingCopyOptions,
    ),
    Approved: translateWithNamespace(approvalsNamespace, 'Label.Approved'),
    Rejected: translateWithNamespace(approvalsNamespace, 'Label.Rejected'),
    Cancelled: translateWithNamespace(approvalsNamespace, 'Label.Cancelled'),
    Invalid: translateWithNamespace(approvalsNamespace, 'Label.Unknown'),
  };
  const allLabel = translateWithNamespace(approvalsNamespace, 'Label.All');
  const rejectLabel = tPendingTranslation(
    'Reject',
    'Action to reject a content submission.',
    translationKey('Action.RejectContentApproval', TranslationNamespace.AgreementsManager),
    undefined,
    pendingCopyOptions,
  );
  const decisionErrorMessage = tPendingTranslation(
    'Could not save your decision. Try again.',
    'Error shown when an IP holder approval decision fails to save.',
    translationKey('Error.SaveContentApprovalDecision', TranslationNamespace.AgreementsManager),
    undefined,
    pendingCopyOptions,
  );
  const moderationUnavailableMessage = tPendingTranslation(
    "We couldn't check your rejection reason against our rules right now. Try again in a moment.",
    'Error shown when moderation could not check a rejection reason; the draft is kept for another attempt.',
    translationKey('Error.CheckContentApprovalRejection', TranslationNamespace.AgreementsManager),
    undefined,
    pendingCopyOptions,
  );
  const itemLabel = translateWithNamespace(approvalsNamespace, 'Label.Item');
  const licenseLabel = translateWithNamespace(approvalsNamespace, 'Label.License');
  const creatorLabel = translateWithNamespace(approvalsNamespace, 'Label.Creator');
  const typeLabel = translateWithNamespace(approvalsNamespace, 'Label.Type');
  const dateLabel = tPendingTranslation(
    'Submitted',
    'Label for when the request was submitted.',
    translationKey('Label.ContentApprovalSubmitted', TranslationNamespace.AgreementsManager),
    undefined,
    pendingCopyOptions,
  );
  const statusLabel = tPendingTranslation(
    'Approval status',
    'Column for the review status.',
    translationKey('Label.ContentApprovalStatus', TranslationNamespace.AgreementsManager),
    undefined,
    pendingCopyOptions,
  );
  const limited = translateWithNamespace(TranslationNamespace.ConfigureItem, 'Label.Limited');
  const nonLimited = translateWithNamespace(TranslationNamespace.ConfigureItem, 'Label.NonLimited');
  const unavailable = '—';
  const selectedKind =
    selected?.itemKind === 'Collectible'
      ? tPendingTranslation(
          'Collectible',
          'Identifies the content being reviewed as a collectible edit. Appears in the approval details, for example as “Collectible ID 123.”',
          translationKey(
            'Label.ContentApprovalCollectible',
            TranslationNamespace.AgreementsManager,
          ),
          undefined,
          pendingCopyOptions,
        )
      : selected?.itemKind
        ? translateWithNamespace(TranslationNamespace.Creations, `Label.${selected.itemKind}`)
        : unavailable;
  const collectibleTypeLabel = (type: 'Limited' | 'NonLimited' | undefined) =>
    type === 'Limited' ? limited : type === 'NonLimited' ? nonLimited : unavailable;
  const formatSubmitted = (date?: Date) =>
    date ? formatDate(date, locale ?? Locale.English) : unavailable;
  const formatSaleTime = (date: Date) =>
    new Intl.DateTimeFormat(locale ?? Locale.English, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  const yesNo = (value?: boolean) =>
    value === undefined
      ? unavailable
      : value
        ? translateWithNamespace(TranslationNamespace.Controls, 'Action.Yes')
        : translateWithNamespace(TranslationNamespace.Controls, 'Action.No');
  const robux = (price?: number) =>
    price === undefined
      ? unavailable
      : tPendingTranslation(
          '{price} Robux',
          'Submitted price in Robux.',
          translationKey('Label.ContentApprovalRobux', TranslationNamespace.AgreementsManager),
          {
            price: String(price),
          },
          pendingCopyOptions,
        );
  const saleLocationLabel = {
    1: tPendingTranslation(
      'Marketplace, Experiences',
      'Sale locations for a collectible.',
      translationKey(
        'Label.ContentApprovalMarketplaceAndExperiences',
        TranslationNamespace.AgreementsManager,
      ),
      undefined,
      pendingCopyOptions,
    ),
    2: translateWithNamespace(TranslationNamespace.ConfigureItem, 'Label.ExperiencesAndDevAPIOnly'),
    3: translateWithNamespace(TranslationNamespace.ConfigureItem, 'Label.MarketplaceOnly'),
    4: translateWithNamespace(
      TranslationNamespace.ConfigureItem,
      'Label.MarketplaceandExperiencesById',
    ),
  };

  return (
    <div className={styles.page}>
      <HubMeta title={title} />
      <p className='margin-none text-body-medium content-default'>
        {tPendingTranslation(
          'Items creators submitted under your license agreements. Approve or reject each before it can be published.',
          'Introductory copy on the IP holder approvals page.',
          translationKey('Description.ContentApprovals', TranslationNamespace.AgreementsManager),
          undefined,
          pendingCopyOptions,
        )}
      </p>
      {isPending ? (
        <PageLoading />
      ) : isError || accessError ? (
        <IpLoadError error={accessError ?? error} />
      ) : (
        <>
          <fieldset className={styles.filters} ref={filterGroup}>
            <legend>
              <VisuallyHidden>
                {tPendingTranslation(
                  'Filter by approval status',
                  'Accessible label for the approval status filters.',
                  translationKey(
                    'Label.ContentApprovalFilters',
                    TranslationNamespace.AgreementsManager,
                  ),
                  undefined,
                  pendingCopyOptions,
                )}
              </VisuallyHidden>
            </legend>
            {filters.map((option) => (
              <Chip
                key={option}
                size='Medium'
                isChecked={filter === option}
                onCheckedChange={() => {
                  setFilter(option);
                  setPage(0);
                }}
                text={tPendingTranslation(
                  '{label} ({count})',
                  'Approval filter name followed by the number of matching submissions.',
                  translationKey(
                    'Label.ContentApprovalFilterCount',
                    TranslationNamespace.AgreementsManager,
                  ),
                  {
                    label: option === 'All' ? allLabel : statusLabels[option],
                    count: String(
                      approvals.filter(({ status }) => option === 'All' || status === option)
                        .length,
                    ),
                  },
                  pendingCopyOptions,
                )}
              />
            ))}
          </fieldset>
          {displayedApprovals.length > 0 ? (
            <div className='scroll-x'>
              <Table size='Medium' variant='Framed' aria-label={title} className={styles.table}>
                <colgroup>
                  <col className={styles.primaryColumn} />
                  <col className={styles.primaryColumn} />
                  <col />
                  <col />
                  <col />
                  <col />
                </colgroup>
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>{itemLabel}</TableHeaderCell>
                    <TableHeaderCell>{licenseLabel}</TableHeaderCell>
                    <TableHeaderCell>{creatorLabel}</TableHeaderCell>
                    <TableHeaderCell>{typeLabel}</TableHeaderCell>
                    <TableHeaderCell>{dateLabel}</TableHeaderCell>
                    <TableHeaderCell align='center'>{statusLabel}</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedApprovals.map((approval) => {
                    const details = approval.agreementId
                      ? detailsByAgreement.get(approval.agreementId)
                      : undefined;
                    return (
                      <TableRow key={approval.id} className={styles.row}>
                        <TableCell>
                          <Button
                            variant='Utility'
                            size='Small'
                            className={styles.itemButton}
                            aria-haspopup='dialog'
                            data-approval-id={approval.id}
                            onClick={reviewApproval}>
                            <span className='flex min-width-0 items-center gap-small'>
                              <ApprovalThumbnail artwork={artworkFor(approval)} />
                              <span className='text-truncate-end'>
                                {approval.contentName ?? approval.itemId ?? unavailable}
                              </span>
                            </span>
                          </Button>
                        </TableCell>
                        <TableCell>
                          <span className='flex items-center gap-small'>
                            <ApprovalThumbnail
                              isLicense
                              artwork={
                                details?.listingArtworkId
                                  ? { kind: 'Asset', id: details.listingArtworkId }
                                  : undefined
                              }
                            />
                            <span className='text-truncate-end'>
                              {details?.licenseName ?? unavailable}
                            </span>
                          </span>
                        </TableCell>
                        <TableCell>{details?.creatorLabel ?? unavailable}</TableCell>
                        <TableCell>{collectibleTypeLabel(approval.collectibleType)}</TableCell>
                        <TableCell>{formatSubmitted(approval.createdAt)}</TableCell>
                        <TableCell align='center'>
                          <StatusLabel
                            status={approval.status}
                            label={statusLabels[approval.status]}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyStateBorder>
              <EmptyState
                size='small'
                title={
                  filter === 'All'
                    ? tPendingTranslation(
                        'No approval requests yet.',
                        'Empty state for the IP holder approvals list.',
                        translationKey(
                          'Label.NoContentApprovals',
                          TranslationNamespace.AgreementsManager,
                        ),
                        undefined,
                        pendingCopyOptions,
                      )
                    : tPendingTranslation(
                        'No approvals with this status.',
                        'Empty state for a selected approval status filter.',
                        translationKey(
                          'Label.NoMatchingContentApprovals',
                          TranslationNamespace.AgreementsManager,
                        ),
                        undefined,
                        pendingCopyOptions,
                      )
                }
              />
            </EmptyStateBorder>
          )}
          {lastPage > 0 && (
            <div className='flex items-center justify-end gap-small'>
              <span>
                {translateWithNamespace(TranslationNamespace.Table, 'Label.PageRange', {
                  pageRange: `${firstRow + 1}-${firstRow + displayedApprovals.length}`,
                  totalPageCount: String(filteredApprovals.length),
                })}
              </span>
              <IconButton
                size='Small'
                variant='Utility'
                icon='icon-regular-chevron-small-left'
                ariaLabel={translateWithNamespace(
                  TranslationNamespace.Table,
                  'Action.PreviousPage',
                )}
                isDisabled={page === 0}
                onClick={() => setPage(page - 1)}
              />
              <IconButton
                size='Small'
                variant='Utility'
                icon='icon-regular-chevron-small-right'
                ariaLabel={translateWithNamespace(TranslationNamespace.Table, 'Action.NextPage')}
                isDisabled={page === lastPage}
                onClick={() => setPage(page + 1)}
              />
            </div>
          )}
        </>
      )}
      <SheetRoot open={selected !== undefined} onOpenChange={onOpenChange}>
        {selected ? (
          <SheetContent
            largeScreenVariant='side'
            className={styles.reviewSheet}
            largeScreenClassName={styles.desktopSheet}
            mobileLandscapeClassName={styles.desktopSheet}
            onCloseAutoFocus={restoreFocus}
            closeLabel={closeLabel}>
            <div
              className={`${styles.reviewHeader} grid items-start gap-medium [grid-template-columns:auto_minmax(0,1fr)]`}>
              <ApprovalArtworkPreview
                key={selected.id}
                artwork={selectedArtwork}
                itemName={selected.contentName ?? selected.itemId ?? unavailable}
                label={translateWithNamespace(
                  TranslationNamespace.AgreementsManager,
                  'Label.ImagePreview',
                )}
                closeLabel={closeLabel}
              />
              <div>
                <SheetTitle className={styles.reviewTitle}>
                  {selected.contentName ?? selected.itemId ?? unavailable}
                </SheetTitle>
                <div className={styles.reviewMetadata}>
                  <SheetDescription>
                    <span className='content-muted'>
                      {[selectedDetails?.licenseName, selectedDetails?.creatorLabel]
                        .filter(Boolean)
                        .join(' · ') || unavailable}
                    </span>
                  </SheetDescription>
                  <div className='flex wrap items-center gap-small'>
                    <StatusLabel status={selected.status} label={statusLabels[selected.status]} />
                    {selected.agreementId ? (
                      <Link asChild size='Small' variant='Standalone' underline='hover'>
                        <NextLink href={IPH_AGREEMENT_DETAILS_HREF(selected.agreementId)}>
                          {translateWithNamespace(approvalsNamespace, 'Action.ViewAgreement')}
                        </NextLink>
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
            <Divider />
            <SheetBody
              hasPaddingX={false}
              className={`${styles.reviewBody} flex min-height-0 flex-col text-body-small`}>
              <h2 className={styles.submissionHeading}>
                {tPendingTranslation(
                  'Submission',
                  'Heading for the submitted values under review.',
                  translationKey(
                    'Heading.ContentApprovalSubmission',
                    TranslationNamespace.AgreementsManager,
                  ),
                  undefined,
                  pendingCopyOptions,
                )}
              </h2>
              <dl className={styles.details}>
                {[
                  [
                    'item',
                    itemLabel,
                    tPendingTranslation(
                      '{kind} ID {id}',
                      'Type and identifier of the submitted content.',
                      translationKey(
                        'Label.ContentApprovalItemIdentifier',
                        TranslationNamespace.AgreementsManager,
                      ),
                      { kind: selectedKind, id: selected.itemId ?? unavailable },
                      pendingCopyOptions,
                    ),
                  ],
                  [
                    'name',
                    translateWithNamespace(approvalsNamespace, 'Label.Name'),
                    selected.contentName ?? unavailable,
                  ],
                  [
                    'description',
                    translateWithNamespace(approvalsNamespace, 'Label.Description'),
                    selected.description ?? unavailable,
                  ],
                  [
                    'content',
                    translateWithNamespace(TranslationNamespace.Navigation, 'Heading.Content'),
                    selected.contentVersion === undefined
                      ? selectedKind
                      : tPendingTranslation(
                          '{kind} · version {version}',
                          'Version of the submitted content.',
                          translationKey(
                            'Label.ContentApprovalVersion',
                            TranslationNamespace.AgreementsManager,
                          ),
                          { kind: selectedKind, version: String(selected.contentVersion) },
                          pendingCopyOptions,
                        ),
                  ],
                  [
                    'collectible-type',
                    tPendingTranslation(
                      'Collectible type',
                      'Label for the submitted collectible type.',
                      translationKey(
                        'Label.ContentApprovalCollectibleType',
                        TranslationNamespace.AgreementsManager,
                      ),
                      undefined,
                      pendingCopyOptions,
                    ),
                    collectibleTypeLabel(selected.collectibleType),
                  ],
                  [
                    'quantity',
                    translateWithNamespace(TranslationNamespace.ConfigureItem, 'Label.Quantity'),
                    selected.collectibleType === 'NonLimited'
                      ? translateWithNamespace(
                          TranslationNamespace.ConfigureItem,
                          'Label.UnlimitedQuantity',
                        )
                      : selected.quantity === undefined
                        ? unavailable
                        : tPendingTranslation(
                            '{quantity} units',
                            'Quantity of a limited collectible.',
                            translationKey(
                              'Label.ContentApprovalUnits',
                              TranslationNamespace.AgreementsManager,
                            ),
                            { quantity: String(selected.quantity) },
                            pendingCopyOptions,
                          ),
                  ],
                  [
                    'resale',
                    translateWithNamespace(approvalsNamespace, 'Label.ResellAllowed'),
                    yesNo(selected.isResellable),
                  ],
                  [
                    'price',
                    selected.isFree === false
                      ? translateWithNamespace(approvalsNamespace, 'Label.MinimumPrice')
                      : translateWithNamespace(TranslationNamespace.ConfigureItem, 'Label.Price'),
                    selected.isFree === true
                      ? translateWithNamespace(TranslationNamespace.Creations, 'Label.Free')
                      : robux(selected.priceInRobux),
                  ],
                  ...(selected.isFree === false
                    ? [
                        [
                          'price-offset',
                          translateWithNamespace(
                            TranslationNamespace.ConfigureItem,
                            'Label.AmountAbovePriceFloor',
                          ),
                          robux(selected.priceOffset),
                        ],
                        [
                          'regional-pricing',
                          translateWithNamespace(
                            TranslationNamespace.ConfigureItem,
                            'Label.RegionalPricing',
                          ),
                          yesNo(selected.regionalPricing),
                        ],
                      ]
                    : []),
                  ...(selected.quantityLimitPerUser !== undefined
                    ? [
                        [
                          'quantity-limit',
                          translateWithNamespace(
                            TranslationNamespace.ConfigureItem,
                            'Label.LimitCopiesPerUser',
                          ),
                          selected.quantityLimitPerUser === 0
                            ? translateWithNamespace(
                                TranslationNamespace.ConfigureItem,
                                'Label.NoLimit',
                              )
                            : selected.quantityLimitPerUser,
                        ],
                      ]
                    : []),
                  [
                    'sale-location',
                    translateWithNamespace(
                      TranslationNamespace.ConfigureItem,
                      'Label.SaleLocation',
                    ),
                    selected.saleLocationType === undefined
                      ? unavailable
                      : [saleLocationLabel[selected.saleLocationType], ...selected.placeIds].join(
                          ' · ',
                        ),
                  ],
                  ...(selected.onSale === undefined
                    ? []
                    : [
                        [
                          'on-sale',
                          translateWithNamespace(
                            TranslationNamespace.ConfigureItem,
                            'Label.OnSale',
                          ),
                          yesNo(selected.onSale),
                        ],
                      ]),
                  ...(selected.onSaleTime
                    ? [
                        [
                          'on-sale-time',
                          translateWithNamespace(TranslationNamespace.Creations, 'Label.OnSaleOn'),
                          formatSaleTime(selected.onSaleTime),
                        ],
                      ]
                    : []),
                  ...(selected.offSaleTime
                    ? [
                        [
                          'off-sale-time',
                          translateWithNamespace(TranslationNamespace.Creations, 'Label.OffSaleOn'),
                          formatSaleTime(selected.offSaleTime),
                        ],
                      ]
                    : []),
                  ...(selected.rentalOptIn === undefined
                    ? []
                    : [
                        [
                          'rentals',
                          tPendingTranslation(
                            'Rentals enabled',
                            'Label for the Yes/No field showing whether the creator enabled rentals in the submitted collectible listing.',
                            translationKey(
                              'Label.ContentApprovalRentalsEnabled',
                              TranslationNamespace.AgreementsManager,
                            ),
                            undefined,
                            pendingCopyOptions,
                          ),
                          yesNo(selected.rentalOptIn),
                        ],
                      ]),
                  [
                    'source',
                    tPendingTranslation(
                      'Submitted from',
                      'Label for the page where the request originated.',
                      translationKey(
                        'Label.ContentApprovalSource',
                        TranslationNamespace.AgreementsManager,
                      ),
                      undefined,
                      pendingCopyOptions,
                    ),
                    !selected.itemKind
                      ? unavailable
                      : selected.itemKind !== 'Collectible'
                        ? tPendingTranslation(
                            'Marketplace publishing page',
                            'Source of a first-publish approval request.',
                            translationKey(
                              'Label.ContentApprovalPublishingPage',
                              TranslationNamespace.AgreementsManager,
                            ),
                            undefined,
                            pendingCopyOptions,
                          )
                        : tPendingTranslation(
                            'Item configuration page',
                            'Source of a collectible edit approval request.',
                            translationKey(
                              'Label.ContentApprovalConfigurePage',
                              TranslationNamespace.AgreementsManager,
                            ),
                            undefined,
                            pendingCopyOptions,
                          ),
                  ],
                  [
                    'submitted',
                    dateLabel,
                    selectedDetails?.creatorUsername && selected.createdAt
                      ? tPendingTranslation(
                          '{date} by @{username}',
                          'Submission date and creator username.',
                          translationKey(
                            'Label.ContentApprovalSubmittedBy',
                            TranslationNamespace.AgreementsManager,
                          ),
                          {
                            date: formatSubmitted(selected.createdAt),
                            username: selectedDetails.creatorUsername,
                          },
                          pendingCopyOptions,
                        )
                      : formatSubmitted(selected.createdAt),
                  ],
                  ...(selected.decisionNote
                    ? [
                        [
                          'decision-note',
                          selected.status === 'Rejected'
                            ? translateWithNamespace(approvalsNamespace, 'Label.RejectionReason')
                            : tPendingTranslation(
                                'Decision note',
                                'Label for an optional note recorded with an approval decision. Rejections use “Rejection reason” instead.',
                                translationKey(
                                  'Label.ContentApprovalDecisionNote',
                                  TranslationNamespace.AgreementsManager,
                                ),
                                undefined,
                                pendingCopyOptions,
                              ),
                          selected.decisionNote,
                        ],
                      ]
                    : []),
                ].map(([key, label, value]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <p className={`${styles.lockNote} radius-small bg-shift-100`}>
                {tPendingTranslation(
                  'Approval is for these submitted values. Changes to the reviewed fields need a new request.',
                  'Explains which listing values this approval covers.',
                  translationKey(
                    'Description.ContentApprovalLockedFields',
                    TranslationNamespace.AgreementsManager,
                  ),
                  undefined,
                  pendingCopyOptions,
                )}
              </p>
              {canDecide && selected.status === 'Pending' && !selected.canReview ? (
                <output>
                  {tPendingTranslation(
                    'This request can’t be reviewed because some submitted values are unavailable.',
                    'Message shown on a pending approval when the submitted listing data is incomplete. Explains why the reviewer cannot approve or reject the request.',
                    translationKey(
                      'Label.ContentApprovalSnapshotUnavailable',
                      TranslationNamespace.AgreementsManager,
                    ),
                    undefined,
                    pendingCopyOptions,
                  )}
                </output>
              ) : null}
              {decisionFailed && !isRejecting ? (
                <p role='alert' className='margin-none text-body-small content-system-alert'>
                  {decisionErrorMessage}
                </p>
              ) : null}
              {selectedArtwork ? (
                <ApprovalReviewArtwork
                  key={`${selectedArtwork.kind}:${selectedArtwork.id}`}
                  artwork={selectedArtwork}
                />
              ) : null}
            </SheetBody>
            {canDecideSelected ? (
              <>
                <SheetActions className={styles.actions}>
                  <Button size='Large' variant='Emphasis' isDisabled={isSaving} onClick={approve}>
                    {tPendingTranslation(
                      'Approve',
                      'Action to approve a content submission.',
                      translationKey(
                        'Action.ApproveContentApproval',
                        TranslationNamespace.AgreementsManager,
                      ),
                      undefined,
                      pendingCopyOptions,
                    )}
                  </Button>
                  <Button
                    size='Large'
                    variant='Standard'
                    className={styles.reject}
                    aria-haspopup='dialog'
                    isDisabled={isSaving}
                    onClick={openRejection}>
                    {rejectLabel}
                  </Button>
                </SheetActions>
                <Dialog
                  open={isRejecting}
                  onOpenChange={(open) => {
                    if (!open) {
                      dismissRejection();
                    }
                  }}
                  size='Medium'
                  isModal
                  hasCloseAffordance={false}>
                  <DialogContent className={styles.rejectionDialog}>
                    <form onSubmit={submitRejection}>
                      <DialogBody className={`${styles.rejectionBody} flex flex-col gap-medium`}>
                        <DialogTitle className='margin-none text-heading-small'>
                          {tPendingTranslation(
                            'Reject this submission',
                            'Title of the approval rejection confirmation dialog.',
                            translationKey(
                              'Heading.RejectContentApproval',
                              TranslationNamespace.AgreementsManager,
                            ),
                            undefined,
                            pendingCopyOptions,
                          )}
                        </DialogTitle>
                        <p className='margin-none text-body-medium'>
                          {tPendingTranslation(
                            'This information will be shown to the creator.',
                            'Helper text in the rejection dialog explaining that the creator can see the rejection reason.',
                            translationKey(
                              'Description.ContentApprovalRejectionReasonVisibility',
                              TranslationNamespace.AgreementsManager,
                            ),
                            undefined,
                            pendingCopyOptions,
                          )}
                        </p>
                        <TextArea
                          {...register('reason', {
                            onChange: () => {
                              if (decisionFailed) {
                                resetDecision();
                              }
                            },
                          })}
                          label={tPendingTranslation(
                            'Reason (required)',
                            'Label for the required approval rejection reason.',
                            translationKey(
                              'Label.ContentApprovalRejectionReason',
                              TranslationNamespace.AgreementsManager,
                            ),
                            undefined,
                            pendingCopyOptions,
                          )}
                          size='Medium'
                          rows={2}
                          textareaClassName='[resize:none]'
                          maxLength={MAX_REJECTION_REASON_LENGTH}
                          required
                          readOnly={isSaving}
                          hasError={noteBlocked}
                          aria-invalid={noteBlocked}
                          helperText={
                            noteBlocked ? (
                              <span role='alert'>
                                {translateWithNamespace(
                                  approvalsNamespace,
                                  'Label.ModerationRejectionReasonGeneric',
                                )}
                              </span>
                            ) : (
                              translateWithNamespace(
                                TranslationNamespace.ConfigureItem,
                                'Label.CharacterCount',
                                {
                                  characterCount: String(rejectionReason.length),
                                  totalCharacters: String(MAX_REJECTION_REASON_LENGTH),
                                },
                              )
                            )
                          }
                        />
                        {decisionFailed && !noteBlocked ? (
                          <p
                            role='alert'
                            className='margin-none text-body-small content-system-alert'>
                            {moderationFailure
                              ? moderationUnavailableMessage
                              : decisionErrorMessage}
                          </p>
                        ) : null}
                      </DialogBody>
                      <Divider />
                      <DialogFooter className={styles.rejectionActions}>
                        <Button
                          type='button'
                          variant='Standard'
                          size='Medium'
                          isDisabled={isSaving}
                          onClick={dismissRejection}>
                          {translateWithNamespace(TranslationNamespace.Controls, 'Action.Cancel')}
                        </Button>
                        <Button
                          type='submit'
                          variant='Emphasis'
                          size='Medium'
                          isDisabled={isSaving || noteBlocked || !rejectionReason.trim()}>
                          {rejectLabel}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </>
            ) : null}
          </SheetContent>
        ) : null}
      </SheetRoot>
    </div>
  );
};

export const IphApprovalsView = withTranslation(IphApprovals, [
  approvalsNamespace,
  TranslationNamespace.Controls,
  TranslationNamespace.Navigation,
  TranslationNamespace.Creations,
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Table,
]);

const IphApprovalsContainer = () => {
  const { account, user } = useCurrentAccountContext();
  return account?.id ? (
    <IphApprovalsView
      key={account.id}
      accountId={account.id}
      canDecide={user?.role === UserRoleEnum.Owner || user?.role === UserRoleEnum.Editor}
    />
  ) : null;
};

export default IphApprovalsContainer;
