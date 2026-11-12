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
import { UnifiedMatchesOfferResultStatus } from './selection/types';
import UnifiedMatchesSelectionBar from './selection/UnifiedMatchesSelectionBar';
import { useUnifiedMatchesSelection } from './selection/UnifiedMatchesSelectionProvider';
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
  const offerLicensesLabel = tPendingTranslation(
    'Offer licenses',
    'Button that reviews license offers for selected Games matches.',
    translationKey(
      'Action.UnifiedMatches.OfferGamesLicenses',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const handleOpenBulkOfferReview = useCallback(() => {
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
      disabledReason: offerLicenseDisabledReason,
    }),
    [handleOpenBulkOfferReview, offerLicenseDisabledReason, offerLicensesLabel],
  );
  const tableSelectionContent = licensingResults ? undefined : (
    <UnifiedMatchesSelectionBar hasTopMargin={false} licensingAction={licensingAction} />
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
    </>
  );
};

export default UnifiedGamesMatchesTab;
