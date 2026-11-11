import { useCallback, useMemo, useState } from 'react';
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
import UnifiedUniverseMatchesTable from './components/UnifiedUniverseMatchesTable';
import UnifiedMatchesSelectionBar from './selection/UnifiedMatchesSelectionBar';
import { useUnifiedMatchesSelection } from './selection/UnifiedMatchesSelectionProvider';
import mapBatchOfferResults from './utils/mapBatchOfferResults';
import mapUniverseCandidateToSelectionItem from './utils/mapUniverseCandidateToSelectionItem';

const UnifiedGamesMatchesTab = () => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { features, user } = useCurrentAccountContext();
  const {
    selections,
    licensingAvailability,
    addSelections,
    isSelected,
    removeSelection,
    toggleSelection,
  } = useUnifiedMatchesSelection();
  const [isBulkOfferReviewOpen, setIsBulkOfferReviewOpen] = useState(false);
  const [hasBatchResultError, setHasBatchResultError] = useState(false);
  const [bulkPromotedCandidateIds, setBulkPromotedCandidateIds] = useState<readonly string[]>();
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
    setHasBatchResultError(false);
    setIsBulkOfferReviewOpen(true);
  }, [resetBatchPromote]);
  const handleBulkOfferReviewOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        resetBatchPromote();
        setHasBatchResultError(false);
      }
      setIsBulkOfferReviewOpen(isOpen);
    },
    [resetBatchPromote],
  );
  const handleSubmitBulkOffer = useCallback(
    ({ licenseId, enableMonetization }: UnifiedGamesBulkOfferTerms) => {
      const candidateIds = selections.map(({ id }) => id);
      setHasBatchResultError(false);
      void batchPromote({ candidateIds, licenseId, enableMonetization })
        .then(({ results }) => {
          const licensingResults = mapBatchOfferResults(candidateIds, results);
          if (!licensingResults.some(({ agreementId }) => agreementId !== undefined)) {
            setHasBatchResultError(true);
            return;
          }
          setBulkPromotedCandidateIds(
            licensingResults.flatMap(({ agreementId, selectionId }) =>
              agreementId === undefined ? [] : [selectionId],
            ),
          );
          candidateIds.forEach(removeSelection);
          setIsBulkOfferReviewOpen(false);
        })
        .catch(() => undefined);
    },
    [batchPromote, removeSelection, selections],
  );
  const licensingAction = useMemo(
    () => ({
      label: offerLicensesLabel,
      onClick: handleOpenBulkOfferReview,
      disabledReason: offerLicenseDisabledReason,
    }),
    [handleOpenBulkOfferReview, offerLicenseDisabledReason, offerLicensesLabel],
  );

  return (
    <>
      <Matches
        candidateType={AgreementCandidateType.Universe}
        universeBulkSelection={bulkSelection}
        universeMatchesTableComponent={UnifiedUniverseMatchesTable}
        offerLicenseDisabledReason={offerLicenseDisabledReason}
        allowIgnoreMatch={user?.role !== UserRoleEnum.Viewer}
        loadAgreementStatuses={features?.enableAgreements === true}
        bulkPromotedCandidateIds={bulkPromotedCandidateIds}
        tableSelectionBar={
          <UnifiedMatchesSelectionBar hasTopMargin={false} licensingAction={licensingAction} />
        }
      />
      <UnifiedGamesBulkOfferReviewSheet
        isOpen={isBulkOfferReviewOpen}
        selections={selections}
        ipFamilyName={ipFamilyQuery.data?.name}
        licenses={licensesQuery.data}
        isLoadingLicenses={licensesQuery.isPending}
        hasLicenseLoadError={licensesQuery.isError}
        isSubmitting={isBatchPromotePending}
        hasSubmissionError={hasBatchPromoteError || hasBatchResultError}
        onOpenChange={handleBulkOfferReviewOpenChange}
        onSubmit={handleSubmitBulkOffer}
      />
    </>
  );
};

export default UnifiedGamesMatchesTab;
