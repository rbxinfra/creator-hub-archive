import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  AgreementCandidateType,
  type AgreementCandidateResponse,
  type AgreementResponse,
} from '@rbx/client-content-licensing-api/v1';
import { AccountStatusEnum, UserRoleEnum } from '@rbx/client-rights/v1';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentAccountContext } from '../components/AccountProvider';
import useIpSnackbar from '../hooks/useIpSnackbar';
import { useIpFamilyQuery } from '../ipFamilies/hooks/ipFamily';
import Matches from '../license-manager/agreements/components/Matches';
import type {
  UniverseMatchesBulkSelection,
  UniverseMatchesBulkSelectionRow,
} from '../license-manager/agreements/components/UniverseMatchesTable';
import {
  useBatchPromoteAgreementCandidatesMutation,
  useLicenseByIpFamilyIdQuery,
} from '../license-manager/agreements/hooks/agreements';
import {
  LicenseManagerClickEvent,
  UnifiedMatchesLicensingGuidanceReason,
  UnifiedMatchesLicensingGuidanceSurface,
  useLicenseManagerLogger,
} from '../license-manager/utils/logger';
import useScrollRef from '../rights/helpers/useScrollRef';
import {
  RMCreateClaimFeatureName,
  useGetRightsFeatureTimeoutIntervention,
} from '../rights/hooks/useInterventions';
import { ACCOUNTS_HREF, CLAIMS_HREF } from '../rights/urls';
import submitGamesBatchOffers from './clients/gamesBatchOfferAdapter';
import MatchRowActions from './components/MatchRowActions';
import UnifiedGamesBulkOfferReviewSheet, {
  type UnifiedGamesBulkOfferTerms,
} from './components/UnifiedGamesBulkOfferReviewSheet';
import UnifiedMatchesOfferSummary from './components/UnifiedMatchesOfferSummary';
import UnifiedUniverseMatchesTable from './components/UnifiedUniverseMatchesTable';
import useBulkOfferWorkflow from './hooks/useBulkOfferWorkflow';
import useLicensingDisabledReason from './hooks/useLicensingDisabledReason';
import useRowEnforcementAction from './hooks/useRowEnforcementAction';
import useRowLicensingAction from './hooks/useRowLicensingAction';
import {
  UnifiedMatchesActionDisabledReason,
  UnifiedMatchesOfferResultStatus,
  type UnifiedMatchesOfferResult,
  type UnifiedMatchesSelectionItem,
} from './selection/types';
import UnifiedMatchesSelectionBar from './selection/UnifiedMatchesSelectionBar';
import { useUnifiedMatchesSelection } from './selection/UnifiedMatchesSelectionProvider';
import UnifiedMatchesSelectionReviewSheet from './selection/UnifiedMatchesSelectionReviewSheet';
import UnifiedGamesEnforcementBridge from './UnifiedGamesEnforcementBridge';
import { UnifiedMatchesTab } from './UnifiedMatchesTabs';
import mapUniverseCandidateToSelectionItem from './utils/mapUniverseCandidateToSelectionItem';

const mergeCandidateIds = (
  current: readonly string[] | undefined,
  next: readonly string[],
): readonly string[] => Array.from(new Set([...(current ?? []), ...next]));

interface UnifiedGamesMatchesTabProps {
  onWorkflowActiveChange: (isActive: boolean) => void;
}

const UnifiedGamesMatchesTab = ({ onWorkflowActiveChange }: UnifiedGamesMatchesTabProps) => {
  const router = useRouter();
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { enqueueSuccessSnackbar } = useIpSnackbar();
  const { account, features, user } = useCurrentAccountContext();
  const { scrollRef } = useScrollRef();
  const { logEvent } = useLicenseManagerLogger();
  const {
    selections,
    licensingResults,
    licensingAvailability,
    enforcementAvailability,
    addSelections,
    clearSelections,
    completeEnforcementSubmission,
    dismissLicensingResults,
    isSelected,
    mergeLicensingResults,
    removeSelection,
    replaceWithLicensingResults,
    toggleSelection,
  } = useUnifiedMatchesSelection();
  const [isBulkOfferReviewOpen, setIsBulkOfferReviewOpen] = useState(false);
  const [isSelectionReviewOpen, setIsSelectionReviewOpen] = useState(false);
  const [enforcementSnapshot, setEnforcementSnapshot] =
    useState<readonly UnifiedMatchesSelectionItem[]>();
  const [enforcementRestoreSnapshot, setEnforcementRestoreSnapshot] =
    useState<readonly UnifiedMatchesSelectionItem[]>();
  const [rowEnforcementTargetId, setRowEnforcementTargetId] = useState<string>();
  const [matchDetailsRequest, setMatchDetailsRequest] = useState<{
    candidate: AgreementCandidateResponse;
  }>();
  const [singleOfferResults, setSingleOfferResults] =
    useState<readonly UnifiedMatchesOfferResult[]>();
  const viewSelectionsButtonRef = useRef<HTMLButtonElement>(null);
  const [bulkPromotedCandidateIds, setBulkPromotedCandidateIds] = useState<readonly string[]>();
  const { intervention } = useGetRightsFeatureTimeoutIntervention(
    RMCreateClaimFeatureName,
    account?.id,
  );
  const isBlockedByFeatureTimeout = Boolean(account && intervention);
  const { mutateAsync: batchPromote } = useBatchPromoteAgreementCandidatesMutation();
  const selectedIpFamilyId = selections[0]?.ipFamilyId ?? '';
  const licensesQuery = useLicenseByIpFamilyIdQuery(
    selectedIpFamilyId,
    isBulkOfferReviewOpen && licensingAvailability.isAvailable,
  );
  const ipFamilyQuery = useIpFamilyQuery(
    isBulkOfferReviewOpen && licensingAvailability.isAvailable ? selectedIpFamilyId : undefined,
  );
  useEffect(() => {
    return () => {
      clearSelections();
      onWorkflowActiveChange(false);
    };
  }, [clearSelections, onWorkflowActiveChange]);

  const handleToggle = useCallback(
    (
      candidate: AgreementCandidateResponse,
      displayName: string,
      creatorDisplayName?: string,
      rootPlaceId?: number,
    ) => {
      const selection = mapUniverseCandidateToSelectionItem(
        candidate,
        displayName,
        creatorDisplayName,
        rootPlaceId,
      );
      if (selection) {
        toggleSelection(selection);
      }
    },
    [toggleSelection],
  );
  const handleToggleAll = useCallback(
    (rows: readonly UniverseMatchesBulkSelectionRow[], shouldSelect: boolean) => {
      if (!shouldSelect) {
        rows.forEach(({ candidate }) => {
          if (candidate.id) {
            removeSelection(candidate.id);
          }
        });
        return;
      }
      addSelections(
        rows.flatMap(({ candidate, displayName, creatorDisplayName, rootPlaceId }) => {
          const selection = mapUniverseCandidateToSelectionItem(
            candidate,
            displayName,
            creatorDisplayName,
            rootPlaceId,
          );
          return selection ? [selection] : [];
        }),
      );
    },
    [addSelections, removeSelection],
  );
  const bulkSelection = useMemo<UniverseMatchesBulkSelection>(
    () => ({
      isSelected,
      onToggle: handleToggle,
      onToggleAll: handleToggleAll,
      onRemove: removeSelection,
    }),
    [handleToggle, handleToggleAll, isSelected, removeSelection],
  );
  const {
    accountDisabledReason: offerLicenseDisabledReason,
    accountDisabledReasonLink: offerLicenseDisabledReasonLink,
    availabilityDisabledReason: licensingAvailabilityDisabledReason,
  } = useLicensingDisabledReason(licensingAvailability);
  const offerLicenseDisabledReasonLinks = useMemo(() => {
    const createTrackedLink = (surface: UnifiedMatchesLicensingGuidanceSurface) =>
      offerLicenseDisabledReasonLink
        ? {
            ...offerLicenseDisabledReasonLink,
            onClick: () => {
              logEvent(LicenseManagerClickEvent.UnifiedMatchesLicensingGuidanceLinkClickEvent, {
                surface,
                tab: UnifiedMatchesTab.Games,
                reason: UnifiedMatchesLicensingGuidanceReason.AccountNotEnabledForLicensing,
              });
            },
          }
        : undefined;

    return {
      bulkSelectionBar: createTrackedLink(UnifiedMatchesLicensingGuidanceSurface.BulkSelectionBar),
      rowActionBar: createTrackedLink(UnifiedMatchesLicensingGuidanceSurface.RowActionBar),
      detailsPanel: createTrackedLink(UnifiedMatchesLicensingGuidanceSurface.DetailsPanel),
      selectionReviewSheet: createTrackedLink(
        UnifiedMatchesLicensingGuidanceSurface.SelectionReviewSheet,
      ),
    };
  }, [logEvent, offerLicenseDisabledReasonLink]);
  let enforcementAvailabilityDisabledReason: string | undefined;
  switch (enforcementAvailability.disabledReason) {
    case UnifiedMatchesActionDisabledReason.SelectionLimitExceeded:
      enforcementAvailabilityDisabledReason = tPendingTranslation(
        'Select up to 250 matches to take action.',
        'Reason bulk enforcement is unavailable when more than 250 matches are selected.',
        translationKey(
          'Error.UnifiedMatches.EnforcementSelectionLimit',
          TranslationNamespace.AgreementsManager,
        ),
      );
      break;
    case UnifiedMatchesActionDisabledReason.ContainsIneligibleItems:
      enforcementAvailabilityDisabledReason = tPendingTranslation(
        'One or more selected matches are not eligible for this action.',
        'Reason bulk enforcement is unavailable when a selected match is not eligible.',
        translationKey('Error.EnforcementIneligible', TranslationNamespace.AgreementsManager),
      );
      break;
    case UnifiedMatchesActionDisabledReason.NoSelection:
    case UnifiedMatchesActionDisabledReason.MissingIpFamily:
    case UnifiedMatchesActionDisabledReason.MixedIpFamilies:
    case undefined:
      break;
  }
  const offerLicensesLabel = tPendingTranslation(
    'Offer licenses',
    'Button that starts offering licenses to selected matches.',
    translationKey('Action.OfferLicenses', TranslationNamespace.AgreementsManager),
  );
  const viewSelectionsLabel = tPendingTranslation(
    'View selections',
    'Button that opens a review of all items selected in the current Matches tab.',
    translationKey('Action.ViewSelections', TranslationNamespace.AgreementsManager),
  );
  const enforcementLabel = features?.enableClaimsAndDisputes
    ? translation.translateWithNamespace(TranslationNamespace.RightsPortal, 'Label.SubmitClaim')
    : tPendingTranslation(
        'Submit removal requests',
        'Button that starts removal requests for selected Unified Matches results.',
        translationKey('Action.SubmitRemovalRequests', TranslationNamespace.AgreementsManager),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      );
  const enforcementAccountDisabledReason =
    account?.status === AccountStatusEnum.Verified
      ? undefined
      : tPendingTranslation(
          'This action isn’t available yet.',
          'Accessible explanation for why a disabled license-offer or claim action cannot be used yet.',
          translationKey('Error.ActionUnavailable', TranslationNamespace.AgreementsManager),
        );
  const handleOpenSelectionReview = useCallback(() => {
    setIsSelectionReviewOpen(true);
  }, []);
  const handleOpenEnforcement = useCallback(() => {
    setIsSelectionReviewOpen(false);
    setEnforcementSnapshot([...selections]);
    setEnforcementRestoreSnapshot(undefined);
    setRowEnforcementTargetId(undefined);
    scrollRef?.scrollTo(0, 0);
    onWorkflowActiveChange(true);
  }, [onWorkflowActiveChange, scrollRef, selections]);
  const handleEnforcementBack = useCallback(() => {
    setEnforcementSnapshot(undefined);
    setEnforcementRestoreSnapshot(undefined);
    setRowEnforcementTargetId(undefined);
    scrollRef?.scrollTo(0, 0);
    onWorkflowActiveChange(false);
  }, [onWorkflowActiveChange, scrollRef]);
  const handleEnforcementSuccess = useCallback(() => {
    if (rowEnforcementTargetId && enforcementRestoreSnapshot) {
      clearSelections();
      addSelections(enforcementRestoreSnapshot.filter(({ id }) => id !== rowEnforcementTargetId));
      enqueueSuccessSnackbar(
        'Message.EnforcementRequestSubmitted',
        undefined,
        tPendingTranslation(
          'Your request was submitted.',
          'Confirmation shown after one Unified Matches claim or removal request is submitted.',
          translationKey(
            'Message.EnforcementRequestSubmitted',
            TranslationNamespace.AgreementsManager,
          ),
        ),
      );
    } else {
      completeEnforcementSubmission(true);
      void router.push(features?.enableClaimsAndDisputes ? CLAIMS_HREF : ACCOUNTS_HREF);
    }
    setEnforcementSnapshot(undefined);
    setEnforcementRestoreSnapshot(undefined);
    setRowEnforcementTargetId(undefined);
    onWorkflowActiveChange(false);
  }, [
    addSelections,
    clearSelections,
    completeEnforcementSubmission,
    enqueueSuccessSnackbar,
    enforcementRestoreSnapshot,
    features?.enableClaimsAndDisputes,
    onWorkflowActiveChange,
    router,
    rowEnforcementTargetId,
    tPendingTranslation,
  ]);
  const handleOpenRowEnforcement = useCallback(
    (selection: UnifiedMatchesSelectionItem) => {
      const restoreSnapshot = [...selections];
      clearSelections();
      addSelections([selection]);
      setEnforcementRestoreSnapshot(restoreSnapshot);
      setRowEnforcementTargetId(selection.id);
      setEnforcementSnapshot([selection]);
      scrollRef?.scrollTo(0, 0);
      onWorkflowActiveChange(true);
    },
    [addSelections, clearSelections, onWorkflowActiveChange, scrollRef, selections],
  );
  const createRowEnforcementAction = useRowEnforcementAction({
    isClaimsAndDisputesEnabled: features?.enableClaimsAndDisputes === true,
    isAccountVerified: account?.status === AccountStatusEnum.Verified,
    isBlockedByFeatureTimeout,
    isBlockedByLicensingResults: Boolean(licensingResults),
    onAction: handleOpenRowEnforcement,
  });
  const createRowLicensingAction = useRowLicensingAction({
    accountDisabledReason: offerLicenseDisabledReason,
    accountDisabledReasonLink: offerLicenseDisabledReasonLinks.rowActionBar,
    requiresLicensingTarget: false,
  });
  const renderUniverseRowActions = useCallback(
    (row: UniverseMatchesBulkSelectionRow, _openDetails: () => void, openOffer: () => void) => {
      const selection = mapUniverseCandidateToSelectionItem(
        row.candidate,
        row.displayName,
        row.creatorDisplayName,
        row.rootPlaceId,
      );
      const licensingAction = createRowLicensingAction(selection);
      const enforcementAction = createRowEnforcementAction(selection);
      return (
        <MatchRowActions
          actions={[
            {
              ...licensingAction,
              onClick: openOffer,
            },
            {
              ...enforcementAction,
              onClick: () => {
                setMatchDetailsRequest({ candidate: row.candidate });
                enforcementAction.onClick();
              },
            },
          ]}
        />
      );
    },
    [createRowEnforcementAction, createRowLicensingAction],
  );
  const getUniverseMatchDetailsAction = useCallback(
    (row: UniverseMatchesBulkSelectionRow) =>
      createRowEnforcementAction(
        mapUniverseCandidateToSelectionItem(
          row.candidate,
          row.displayName,
          row.creatorDisplayName,
          row.rootPlaceId,
        ),
      ),
    [createRowEnforcementAction],
  );
  const handleSingleOfferSuccess = useCallback(
    (row: UniverseMatchesBulkSelectionRow, agreement: AgreementResponse) => {
      const selection = mapUniverseCandidateToSelectionItem(
        row.candidate,
        row.displayName,
        row.creatorDisplayName,
        row.rootPlaceId,
      );
      if (!selection) {
        return;
      }
      removeSelection(selection.id);
      setSingleOfferResults([
        {
          selection,
          status: UnifiedMatchesOfferResultStatus.Succeeded,
          agreementId: agreement.id ?? undefined,
          isRetryable: false,
        },
      ]);
    },
    [removeSelection],
  );
  const handleDismissSingleOfferResults = useCallback(() => {
    setSingleOfferResults(undefined);
  }, []);
  const submitGamesOffers = useCallback(
    (items: Parameters<typeof submitGamesBatchOffers>[0], terms: UnifiedGamesBulkOfferTerms) =>
      submitGamesBatchOffers(items, terms, batchPromote),
    [batchPromote],
  );
  const handleOfferResults = useCallback(
    (results: Parameters<typeof replaceWithLicensingResults>[0]) => {
      setBulkPromotedCandidateIds((current) =>
        mergeCandidateIds(
          current,
          results.flatMap(({ agreementId, selection, status }) =>
            status === UnifiedMatchesOfferResultStatus.Succeeded && agreementId
              ? [selection.id]
              : [],
          ),
        ),
      );
      setIsBulkOfferReviewOpen(false);
    },
    [],
  );
  const offerWorkflow = useBulkOfferWorkflow({
    selections,
    licensingResults,
    submitOffers: submitGamesOffers,
    replaceWithLicensingResults,
    mergeLicensingResults,
    dismissLicensingResults,
    onResults: handleOfferResults,
  });
  const { resetSubmissionError } = offerWorkflow;
  const handleOpenBulkOfferReview = useCallback(() => {
    setIsSelectionReviewOpen(false);
    resetSubmissionError();
    setIsBulkOfferReviewOpen(true);
  }, [resetSubmissionError]);
  const handleBulkOfferReviewOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        resetSubmissionError();
      }
      setIsBulkOfferReviewOpen(isOpen);
    },
    [resetSubmissionError],
  );
  const bulkSelectionLicensingAction = useMemo(
    () => ({
      label: offerLicensesLabel,
      onClick: handleOpenBulkOfferReview,
      disabledReason: offerLicenseDisabledReason ?? licensingAvailabilityDisabledReason,
      disabledReasonLink: offerLicenseDisabledReason
        ? offerLicenseDisabledReasonLinks.bulkSelectionBar
        : undefined,
    }),
    [
      handleOpenBulkOfferReview,
      licensingAvailabilityDisabledReason,
      offerLicenseDisabledReason,
      offerLicenseDisabledReasonLinks.bulkSelectionBar,
      offerLicensesLabel,
    ],
  );
  const selectionReviewLicensingAction = useMemo(
    () => ({
      ...bulkSelectionLicensingAction,
      disabledReasonLink: offerLicenseDisabledReason
        ? offerLicenseDisabledReasonLinks.selectionReviewSheet
        : undefined,
    }),
    [
      bulkSelectionLicensingAction,
      offerLicenseDisabledReason,
      offerLicenseDisabledReasonLinks.selectionReviewSheet,
    ],
  );
  const enforcementAction = useMemo(
    () => ({
      label: enforcementLabel,
      onClick: handleOpenEnforcement,
      disabledReason: enforcementAccountDisabledReason ?? enforcementAvailabilityDisabledReason,
    }),
    [
      enforcementAccountDisabledReason,
      enforcementAvailabilityDisabledReason,
      enforcementLabel,
      handleOpenEnforcement,
    ],
  );
  const viewSelectionsAction = useMemo(
    () => ({ label: viewSelectionsLabel, onClick: handleOpenSelectionReview }),
    [handleOpenSelectionReview, viewSelectionsLabel],
  );
  const hasOfferResults = Boolean(licensingResults ?? singleOfferResults);
  const tableSelectionContent = hasOfferResults ? undefined : (
    <UnifiedMatchesSelectionBar
      hasTopMargin={false}
      viewSelectionsAction={viewSelectionsAction}
      viewSelectionsButtonRef={viewSelectionsButtonRef}
      licensingAction={bulkSelectionLicensingAction}
      enforcementAction={enforcementAction}
    />
  );

  return (
    <>
      <div className={enforcementSnapshot ? 'hidden' : undefined}>
        <Matches
          candidateType={AgreementCandidateType.Universe}
          universeBulkSelection={hasOfferResults ? undefined : bulkSelection}
          universeMatchesTableComponent={UnifiedUniverseMatchesTable}
          renderUniverseRowActions={renderUniverseRowActions}
          getUniverseMatchDetailsAction={getUniverseMatchDetailsAction}
          areSidePanelsSuspended={Boolean(enforcementSnapshot)}
          matchDetailsRequest={matchDetailsRequest}
          onSingleOfferSuccess={handleSingleOfferSuccess}
          offerLicenseDisabledReason={offerLicenseDisabledReason}
          offerLicenseDisabledReasonLink={offerLicenseDisabledReasonLinks.detailsPanel}
          allowIgnoreMatch={user?.role !== UserRoleEnum.Viewer}
          loadAgreementStatuses={features?.enableAgreements === true}
          bulkPromotedCandidateIds={bulkPromotedCandidateIds}
          hiddenCandidateIds={bulkPromotedCandidateIds}
          tableSelectionBar={tableSelectionContent}
        />
        {licensingResults ? (
          <UnifiedMatchesOfferSummary
            results={licensingResults}
            retryingSelectionIds={offerWorkflow.retryingSelectionIds}
            hasRetryError={offerWorkflow.hasRetryError}
            onRetry={offerWorkflow.retry}
            onDismiss={offerWorkflow.dismiss}
          />
        ) : null}
        {singleOfferResults ? (
          <UnifiedMatchesOfferSummary
            results={singleOfferResults}
            retryingSelectionIds={[]}
            hasRetryError={false}
            onRetry={() => undefined}
            onDismiss={handleDismissSingleOfferResults}
          />
        ) : null}
        <UnifiedGamesBulkOfferReviewSheet
          isOpen={isBulkOfferReviewOpen}
          selections={selections}
          ipFamilyName={ipFamilyQuery.data?.name}
          licenses={licensesQuery.data}
          isLoadingLicenses={licensesQuery.isPending}
          hasLicenseLoadError={licensesQuery.isError}
          isSubmitting={offerWorkflow.isSubmitting}
          hasSubmissionError={offerWorkflow.hasSubmissionError}
          onOpenChange={handleBulkOfferReviewOpenChange}
          onSubmit={offerWorkflow.submit}
        />
        <UnifiedMatchesSelectionReviewSheet
          isOpen={isSelectionReviewOpen}
          licensingAction={selectionReviewLicensingAction}
          enforcementAction={enforcementAction}
          returnFocusRef={viewSelectionsButtonRef}
          onOpenChange={setIsSelectionReviewOpen}
        />
      </div>
      {enforcementSnapshot ? (
        <UnifiedGamesEnforcementBridge
          selectionsSnapshot={enforcementSnapshot}
          restoreSelectionsSnapshot={enforcementRestoreSnapshot}
          isClaimsAndDisputesEnabled={features?.enableClaimsAndDisputes === true}
          onBack={handleEnforcementBack}
          onSuccess={handleEnforcementSuccess}
        />
      ) : null}
    </>
  );
};

export default UnifiedGamesMatchesTab;
