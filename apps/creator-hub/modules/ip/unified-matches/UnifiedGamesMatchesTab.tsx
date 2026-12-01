import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AgreementCandidateType,
  type AgreementCandidateResponse,
} from '@rbx/client-content-licensing-api/v1';
import { UserRoleEnum } from '@rbx/client-rights/v1';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentAccountContext } from '../components/AccountProvider';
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
import UnifiedGamesBulkOfferReviewSheet, {
  type UnifiedGamesBulkOfferTerms,
} from './components/UnifiedGamesBulkOfferReviewSheet';
import UnifiedMatchesOfferSummary from './components/UnifiedMatchesOfferSummary';
import UnifiedUniverseMatchesTable from './components/UnifiedUniverseMatchesTable';
import {
  UnifiedMatchesActionDisabledReason,
  UnifiedMatchesOfferResultStatus,
} from './selection/types';
import UnifiedMatchesSelectionBar from './selection/UnifiedMatchesSelectionBar';
import { useUnifiedMatchesSelection } from './selection/UnifiedMatchesSelectionProvider';
import UnifiedMatchesSelectionReviewSheet from './selection/UnifiedMatchesSelectionReviewSheet';
import mapBatchOfferResults from './utils/mapBatchOfferResults';
import mapUniverseCandidateToSelectionItem from './utils/mapUniverseCandidateToSelectionItem';

const mergeCandidateIds = (
  current: readonly string[] | undefined,
  next: readonly string[],
): readonly string[] => Array.from(new Set([...(current ?? []), ...next]));

const UnifiedGamesMatchesTab = () => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { features, user } = useCurrentAccountContext();
  const {
    selections,
    licensingResults,
    licensingAvailability,
    addSelections,
    clearSelections,
    dismissLicensingResults,
    isSelected,
    mergeLicensingResults,
    removeSelection,
    replaceWithLicensingResults,
    toggleSelection,
  } = useUnifiedMatchesSelection();
  const [isBulkOfferReviewOpen, setIsBulkOfferReviewOpen] = useState(false);
  const [isSelectionReviewOpen, setIsSelectionReviewOpen] = useState(false);
  const viewSelectionsButtonRef = useRef<HTMLButtonElement>(null);
  const [submittedTerms, setSubmittedTerms] = useState<UnifiedGamesBulkOfferTerms>();
  const [retryingSelectionIds, setRetryingSelectionIds] = useState<readonly string[]>([]);
  const [hasRetryError, setHasRetryError] = useState(false);
  const [bulkPromotedCandidateIds, setBulkPromotedCandidateIds] = useState<readonly string[]>();
  const isMountedRef = useRef(false);
  const {
    mutateAsync: batchPromote,
    reset: resetBatchPromote,
    isPending: isBatchPromotePending,
    isError: hasBatchPromoteError,
  } = useBatchPromoteAgreementCandidatesMutation();
  const selectedIpFamilyId = selections[0]?.ipFamilyId ?? '';
  const licensesQuery = useLicenseByIpFamilyIdQuery(
    selectedIpFamilyId,
    isBulkOfferReviewOpen && licensingAvailability.isAvailable,
  );
  const ipFamilyQuery = useIpFamilyQuery(
    isBulkOfferReviewOpen && licensingAvailability.isAvailable ? selectedIpFamilyId : undefined,
  );
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearSelections();
    };
  }, [clearSelections]);

  const handleToggle = useCallback(
    (candidate: AgreementCandidateResponse, displayName: string, creatorDisplayName?: string) => {
      const selection = mapUniverseCandidateToSelectionItem(
        candidate,
        displayName,
        creatorDisplayName,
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
        rows.flatMap(({ candidate, displayName, creatorDisplayName }) => {
          const selection = mapUniverseCandidateToSelectionItem(
            candidate,
            displayName,
            creatorDisplayName,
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
  let offerLicenseDisabledReason: string | undefined;
  if (!features?.enableAgreements) {
    offerLicenseDisabledReason = tPendingTranslation(
      'This account isn’t set up for IP licensing.',
      'Reason license offers are unavailable for an account without IP licensing.',
      translationKey(
        'Error.UnifiedMatches.AccountNotEnabledForLicensing',
        TranslationNamespace.AgreementsManager,
      ),
    );
  } else if (user?.role === UserRoleEnum.Viewer) {
    offerLicenseDisabledReason = tPendingTranslation(
      'You need Editor access to offer licenses.',
      'Reason license offers are unavailable to an Account Viewer.',
      translationKey(
        'Error.UnifiedMatches.EditorAccessRequiredForLicensing',
        TranslationNamespace.AgreementsManager,
      ),
    );
  }
  let licensingAvailabilityDisabledReason: string | undefined;
  switch (licensingAvailability.disabledReason) {
    case UnifiedMatchesActionDisabledReason.SelectionLimitExceeded:
      licensingAvailabilityDisabledReason = tPendingTranslation(
        'You can offer licenses to up to 10 matches at a time.',
        'License offer limit shown when more than 10 matches are selected.',
        translationKey(
          'Error.UnifiedMatches.LicensingSelectionLimit',
          TranslationNamespace.AgreementsManager,
        ),
      );
      break;
    case UnifiedMatchesActionDisabledReason.ContainsIneligibleItems:
      licensingAvailabilityDisabledReason = tPendingTranslation(
        'One or more selected matches cannot receive a license offer.',
        'Reason bulk licensing is unavailable when a selected match is not eligible.',
        translationKey(
          'Error.UnifiedMatches.LicensingIneligible',
          TranslationNamespace.AgreementsManager,
        ),
      );
      break;
    case UnifiedMatchesActionDisabledReason.MissingIpFamily:
      licensingAvailabilityDisabledReason = tPendingTranslation(
        'Every selected match must belong to an IP Family.',
        'Reason bulk licensing is unavailable when a selected match has no IP Family.',
        translationKey(
          'Error.UnifiedMatches.MissingIpFamily',
          TranslationNamespace.AgreementsManager,
        ),
      );
      break;
    case UnifiedMatchesActionDisabledReason.MixedIpFamilies:
      licensingAvailabilityDisabledReason = tPendingTranslation(
        'You can offer licenses to matches from one IP Family at a time.',
        'License offer limit shown when selected matches use different IP Families.',
        translationKey(
          'Error.UnifiedMatches.MixedIpFamilies',
          TranslationNamespace.AgreementsManager,
        ),
      );
      break;
    case UnifiedMatchesActionDisabledReason.NoSelection:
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
  const handleOpenSelectionReview = useCallback(() => {
    setIsSelectionReviewOpen(true);
  }, []);
  const handleOpenBulkOfferReview = useCallback(() => {
    setIsSelectionReviewOpen(false);
    resetBatchPromote();
    setIsBulkOfferReviewOpen(true);
  }, [resetBatchPromote]);
  const handleBulkOfferReviewOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        resetBatchPromote();
      }
      setIsBulkOfferReviewOpen(isOpen);
    },
    [resetBatchPromote],
  );
  const handleSubmitBulkOffer = useCallback(
    (terms: UnifiedGamesBulkOfferTerms) => {
      const submittedSelections = [...selections];
      const candidateIds = submittedSelections.map(({ id }) => id);
      void batchPromote({ candidateIds, ...terms })
        .then(({ results }) => {
          if (!isMountedRef.current) {
            return;
          }
          const nextLicensingResults = mapBatchOfferResults(submittedSelections, results);
          setSubmittedTerms(terms);
          replaceWithLicensingResults(nextLicensingResults);
          setBulkPromotedCandidateIds((current) =>
            mergeCandidateIds(
              current,
              nextLicensingResults.flatMap(({ agreementId, selection, status }) =>
                status === UnifiedMatchesOfferResultStatus.Succeeded && agreementId
                  ? [selection.id]
                  : [],
              ),
            ),
          );
          setIsBulkOfferReviewOpen(false);
        })
        .catch(() => undefined);
    },
    [batchPromote, replaceWithLicensingResults, selections],
  );
  const handleRetryBulkOffers = useCallback(
    (selectionIds: readonly string[]) => {
      if (!submittedTerms || !licensingResults || selectionIds.length === 0) {
        return;
      }
      const selectionIdsSet = new Set(selectionIds);
      const retrySelections = licensingResults.flatMap(({ isRetryable, selection }) =>
        isRetryable && selectionIdsSet.has(selection.id) ? [selection] : [],
      );
      if (retrySelections.length === 0) {
        return;
      }
      const candidateIds = retrySelections.map(({ id }) => id);
      setRetryingSelectionIds(candidateIds);
      setHasRetryError(false);
      void batchPromote({ candidateIds, ...submittedTerms })
        .then(({ results }) => {
          if (!isMountedRef.current) {
            return;
          }
          const retryResults = mapBatchOfferResults(retrySelections, results);
          mergeLicensingResults(retryResults);
          setBulkPromotedCandidateIds((current) =>
            mergeCandidateIds(
              current,
              retryResults.flatMap(({ agreementId, selection, status }) =>
                status === UnifiedMatchesOfferResultStatus.Succeeded && agreementId
                  ? [selection.id]
                  : [],
              ),
            ),
          );
        })
        .catch(() => {
          if (isMountedRef.current) {
            setHasRetryError(true);
          }
        })
        .finally(() => {
          if (isMountedRef.current) {
            setRetryingSelectionIds([]);
          }
        });
    },
    [batchPromote, licensingResults, mergeLicensingResults, submittedTerms],
  );
  const handleDismissLicensingResults = useCallback(() => {
    setSubmittedTerms(undefined);
    setRetryingSelectionIds([]);
    setHasRetryError(false);
    dismissLicensingResults();
  }, [dismissLicensingResults]);
  const licensingAction = useMemo(
    () => ({
      label: offerLicensesLabel,
      onClick: handleOpenBulkOfferReview,
      disabledReason: offerLicenseDisabledReason ?? licensingAvailabilityDisabledReason,
    }),
    [
      handleOpenBulkOfferReview,
      licensingAvailabilityDisabledReason,
      offerLicenseDisabledReason,
      offerLicensesLabel,
    ],
  );
  const viewSelectionsAction = useMemo(
    () => ({ label: viewSelectionsLabel, onClick: handleOpenSelectionReview }),
    [handleOpenSelectionReview, viewSelectionsLabel],
  );
  const tableSelectionContent = licensingResults ? undefined : (
    <UnifiedMatchesSelectionBar
      hasTopMargin={false}
      viewSelectionsAction={viewSelectionsAction}
      viewSelectionsButtonRef={viewSelectionsButtonRef}
      licensingAction={licensingAction}
    />
  );

  return (
    <>
      <Matches
        candidateType={AgreementCandidateType.Universe}
        universeBulkSelection={licensingResults ? undefined : bulkSelection}
        universeMatchesTableComponent={UnifiedUniverseMatchesTable}
        offerLicenseDisabledReason={offerLicenseDisabledReason}
        allowIgnoreMatch={user?.role !== UserRoleEnum.Viewer}
        loadAgreementStatuses={features?.enableAgreements === true}
        bulkPromotedCandidateIds={bulkPromotedCandidateIds}
        hiddenCandidateIds={bulkPromotedCandidateIds}
        tableSelectionBar={tableSelectionContent}
      />
      {licensingResults ? (
        <UnifiedMatchesOfferSummary
          results={licensingResults}
          retryingSelectionIds={retryingSelectionIds}
          hasRetryError={hasRetryError}
          onRetry={handleRetryBulkOffers}
          onDismiss={handleDismissLicensingResults}
        />
      ) : null}
      <UnifiedGamesBulkOfferReviewSheet
        isOpen={isBulkOfferReviewOpen}
        selections={selections}
        ipFamilyName={ipFamilyQuery.data?.name}
        licenses={licensesQuery.data}
        isLoadingLicenses={licensesQuery.isPending}
        hasLicenseLoadError={licensesQuery.isError}
        isSubmitting={isBatchPromotePending}
        hasSubmissionError={hasBatchPromoteError}
        onOpenChange={handleBulkOfferReviewOpenChange}
        onSubmit={handleSubmitBulkOffer}
      />
      <UnifiedMatchesSelectionReviewSheet
        isOpen={isSelectionReviewOpen}
        licensingAction={licensingAction}
        returnFocusRef={viewSelectionsButtonRef}
        onOpenChange={setIsSelectionReviewOpen}
      />
    </>
  );
};

export default UnifiedGamesMatchesTab;
