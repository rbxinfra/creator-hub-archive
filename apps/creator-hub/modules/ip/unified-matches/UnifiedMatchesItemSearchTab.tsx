import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import type { IPContent, SearchQuery, UnifiedSearchContent } from '@rbx/client-rights/v1';
import {
  AccountStatusEnum,
  IPContentContentTypeEnum,
  IPContentStatusEnum,
} from '@rbx/client-rights/v1';
import { SegmentedControl, type TSegmentedControlIconItem } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentAccountContext } from '../components/AccountProvider';
import useIpSnackbar from '../hooks/useIpSnackbar';
import { SupportedRobloxAssetTypeEnum } from '../ipFamilies/constants';
import { useIpFamiliesQuery, useListAllIpContentsByIpFamily } from '../ipFamilies/hooks/ipFamily';
import { useLicenseByIpFamilyIdQuery } from '../license-manager/agreements/hooks/agreements';
import {
  LicenseManagerClickEvent,
  UnifiedMatchesLicensingGuidanceReason,
  UnifiedMatchesLicensingGuidanceSurface,
  useLicenseManagerLogger,
} from '../license-manager/utils/logger';
import ClaimCreationRestrictionBanner from '../rights/components/error/ClaimCreationRestrictionBanner';
import { SearchSource, SearchType } from '../rights/components/matches/SearchEnums';
import useScrollRef from '../rights/helpers/useScrollRef';
import {
  RMCreateClaimFeatureName,
  useGetRightsFeatureTimeoutIntervention,
} from '../rights/hooks/useInterventions';
import { ACCOUNTS_HREF, CLAIMS_HREF } from '../rights/urls';
import submitAvatarBatchOffers from './clients/avatarBatchOfferAdapter';
import AvatarBulkOfferReviewSheet from './components/AvatarBulkOfferReviewSheet';
import MatchItemDetailsPanel from './components/MatchItemDetailsPanel';
import { MatchRowActionButtons } from './components/MatchRowActions';
import SearchResultList from './components/SearchResultList';
import UnifiedMatchesImageSelectorDialog from './components/UnifiedMatchesImageSelectorDialog';
import UnifiedMatchesOfferSummary from './components/UnifiedMatchesOfferSummary';
import UnifiedMatchesSearchControls from './components/UnifiedMatchesSearchControls';
import UnifiedMatchesSearchResultGrid from './components/UnifiedMatchesSearchResultGrid';
import UnifiedMatchesSearchState from './components/UnifiedMatchesSearchState';
import useBulkOfferWorkflow from './hooks/useBulkOfferWorkflow';
import useLicensingDisabledReason from './hooks/useLicensingDisabledReason';
import useRowEnforcementAction from './hooks/useRowEnforcementAction';
import useRowLicensingAction from './hooks/useRowLicensingAction';
import useUnifiedMatchesSearchQuery from './hooks/useUnifiedMatchesSearchQuery';
import MatchItemEnforcementBridge from './MatchItemEnforcementBridge';
import {
  MAX_ENFORCEMENT_SELECTIONS,
  UnifiedMatchesActionDisabledReason,
  UnifiedMatchesOfferResultStatus,
  type UnifiedMatchesOfferResult,
  type UnifiedMatchesSelectionItem,
} from './selection/types';
import UnifiedMatchesSelectionBar from './selection/UnifiedMatchesSelectionBar';
import { useUnifiedMatchesSelection } from './selection/UnifiedMatchesSelectionProvider';
import UnifiedMatchesSelectionReviewSheet from './selection/UnifiedMatchesSelectionReviewSheet';
import { getUnifiedMatchesSearchResultId } from './utils/mapUnifiedMatchesSearchResultToSelectionItem';
import mapUnifiedMatchesSearchResultToSelectionItem from './utils/mapUnifiedMatchesSearchResultToSelectionItem';

interface UnifiedMatchesItemSearchTabProps {
  source: SearchSource.Avatar | SearchSource.Development;
  isActive: boolean;
  onWorkflowActiveChange: (isActive: boolean) => void;
}

type ItemSearchView = 'grid' | 'list';

const UnifiedMatchesItemSearchTab = ({
  source,
  isActive,
  onWorkflowActiveChange,
}: UnifiedMatchesItemSearchTabProps) => {
  const router = useRouter();
  const translation = useTranslation();
  const { ready: translationReady, translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { enqueueSuccessSnackbar } = useIpSnackbar();
  const { account, features } = useCurrentAccountContext();
  const { scrollRef } = useScrollRef();
  const { logEvent } = useLicenseManagerLogger();
  const {
    addSelections,
    clearSelections,
    completeEnforcementSubmission,
    dismissLicensingResults,
    enforcementAvailability,
    isSelected,
    licensingAvailability,
    licensingResults,
    mergeLicensingResults,
    removeSelection,
    replaceWithLicensingResults,
    selections,
    toggleSelection,
  } = useUnifiedMatchesSelection();
  const [selectedIpFamilyId, setSelectedIpFamilyId] = useState<string>();
  const [searchType, setSearchType] = useState(SearchType.Text);
  const [currentPrimary, setCurrentPrimary] = useState<IPContent>();
  const [currentSecondary, setCurrentSecondary] = useState<IPContent>();
  const [currentImage, setCurrentImage] = useState<IPContent>();
  const [category, setCategory] = useState('');
  const [view, setView] = useState<ItemSearchView>('grid');
  const [detailsResult, setDetailsResult] = useState<UnifiedSearchContent>();
  const [isImageSelectorOpen, setIsImageSelectorOpen] = useState(false);
  const [isSelectionReviewOpen, setIsSelectionReviewOpen] = useState(false);
  const [isBulkOfferReviewOpen, setIsBulkOfferReviewOpen] = useState(false);
  const [isSingleOfferReviewOpen, setIsSingleOfferReviewOpen] = useState(false);
  const [singleOfferSelection, setSingleOfferSelection] = useState<UnifiedMatchesSelectionItem>();
  const [singleOfferResults, setSingleOfferResults] =
    useState<readonly UnifiedMatchesOfferResult[]>();
  const [enforcementSnapshot, setEnforcementSnapshot] =
    useState<readonly UnifiedMatchesSelectionItem[]>();
  const [enforcementRestoreSnapshot, setEnforcementRestoreSnapshot] =
    useState<readonly UnifiedMatchesSelectionItem[]>();
  const [rowEnforcementTargetId, setRowEnforcementTargetId] = useState<string>();
  const [deactivatedEnforcementSnapshot, setDeactivatedEnforcementSnapshot] =
    useState<readonly UnifiedMatchesSelectionItem[]>();
  const viewSelectionsButtonRef = useRef<HTMLButtonElement>(null);
  const { intervention } = useGetRightsFeatureTimeoutIntervention(
    RMCreateClaimFeatureName,
    account?.id,
  );
  const isBlockedByFeatureTimeout = !!account && !!intervention;
  useEffect(
    () => () => {
      onWorkflowActiveChange(false);
    },
    [onWorkflowActiveChange],
  );
  const [previousIsActive, setPreviousIsActive] = useState(isActive);
  if (previousIsActive !== isActive) {
    setPreviousIsActive(isActive);
    if (!isActive) {
      setIsSelectionReviewOpen(false);
      setIsBulkOfferReviewOpen(false);
      setIsSingleOfferReviewOpen(false);
      setDetailsResult(undefined);
      if (enforcementSnapshot) {
        setDeactivatedEnforcementSnapshot(enforcementRestoreSnapshot ?? enforcementSnapshot);
        setEnforcementSnapshot(undefined);
        setEnforcementRestoreSnapshot(undefined);
        setRowEnforcementTargetId(undefined);
      }
    } else {
      setDeactivatedEnforcementSnapshot(undefined);
    }
  }
  useEffect(() => {
    if (isActive || !deactivatedEnforcementSnapshot) {
      return;
    }
    clearSelections();
    addSelections(deactivatedEnforcementSnapshot);
    onWorkflowActiveChange(false);
  }, [
    addSelections,
    clearSelections,
    deactivatedEnforcementSnapshot,
    isActive,
    onWorkflowActiveChange,
  ]);

  const ipFamiliesQuery = useIpFamiliesQuery();
  const ipFamilies = useMemo(
    () => ipFamiliesQuery.data?.ipFamilies ?? [],
    [ipFamiliesQuery.data?.ipFamilies],
  );
  const selectedIpFamilyName = ipFamilies.find(({ id }) => id === selectedIpFamilyId)?.name ?? '';
  const licensingIpFamilyId =
    (isSingleOfferReviewOpen ? singleOfferSelection?.ipFamilyId : selections[0]?.ipFamilyId) ?? '';
  const licensingIpFamilyName = ipFamilies.find(({ id }) => id === licensingIpFamilyId)?.name ?? '';
  const licensesQuery = useLicenseByIpFamilyIdQuery(
    licensingIpFamilyId,
    source === SearchSource.Avatar &&
      (isSingleOfferReviewOpen || (isBulkOfferReviewOpen && licensingAvailability.isAvailable)),
  );
  const ipContentsQuery = useListAllIpContentsByIpFamily(
    { ipFamilyId: selectedIpFamilyId ?? '' },
    { enabled: Boolean(selectedIpFamilyId), staleTime: Infinity },
  );
  const [primaryKeywords, secondaryKeywords, approvedImages, approvedIpContentCount] =
    useMemo(() => {
      const primary: IPContent[] = [];
      const secondary: IPContent[] = [];
      const images: IPContent[] = [];
      const approvedContents =
        ipContentsQuery.data?.ipContents.filter(
          (content) => content.status === IPContentStatusEnum.Approved,
        ) ?? [];
      approvedContents.forEach((content) => {
        if (content.contentType === IPContentContentTypeEnum.Text) {
          if (content.isPrimary) {
            primary.push(content);
          } else {
            secondary.push(content);
          }
          return;
        }
        if (
          content.contentType === IPContentContentTypeEnum.Image ||
          (content.contentType === IPContentContentTypeEnum.Asset &&
            content.robloxAssetType === SupportedRobloxAssetTypeEnum.Image)
        ) {
          images.push(content);
        }
      });
      return [primary, secondary, images, approvedContents.length] as const;
    }, [ipContentsQuery.data?.ipContents]);

  const ipContentIds = useMemo(
    () =>
      searchType === SearchType.Text
        ? [currentPrimary?.id, currentSecondary?.id].filter((id): id is string => id !== undefined)
        : [currentImage?.id].filter((id): id is string => id !== undefined),
    [currentImage?.id, currentPrimary?.id, currentSecondary?.id, searchType],
  );
  const searchQuery = useMemo<SearchQuery>(() => ({ ipContentIds }), [ipContentIds]);
  const searchSource = source === SearchSource.Avatar ? 'avatar' : 'development';
  const searchResponse = useUnifiedMatchesSearchQuery({
    accountId: account?.id ?? '',
    ipFamilyId: selectedIpFamilyId ?? '',
    searchType,
    query: searchQuery,
    source: searchSource,
    category,
  });
  const {
    fetchNextPage,
    isError: isSearchError,
    isFetchNextPageError,
    refetch: refetchSearch,
  } = searchResponse;
  const { isError: isIpFamiliesError, refetch: refetchIpFamilies } = ipFamiliesQuery;
  const { isError: isIpContentsError, refetch: refetchIpContents } = ipContentsQuery;
  const searchResults = useMemo<UnifiedSearchContent[]>(
    () => searchResponse.data?.pages.flatMap((page) => page.matches ?? []) ?? [],
    [searchResponse.data?.pages],
  );
  const responseIpFamilyId = useMemo(
    () => searchResponse.data?.pages.find(({ ipFamilyId }) => ipFamilyId)?.ipFamilyId,
    [searchResponse.data?.pages],
  );

  const handleIpFamilyChange = useCallback(
    (ipFamilyId: string) => {
      setSelectedIpFamilyId(ipFamilyId);
      setCurrentPrimary(undefined);
      setCurrentSecondary(undefined);
      setCurrentImage(undefined);
      setSearchType(SearchType.Text);
      setCategory('');
      setIsImageSelectorOpen(false);
      setIsSingleOfferReviewOpen(false);
      setSingleOfferSelection(undefined);
      setSingleOfferResults(undefined);
      setDetailsResult(undefined);
      clearSelections();
    },
    [clearSelections],
  );
  const handlePrimaryChange = useCallback((keyword?: IPContent) => {
    setCurrentPrimary(keyword);
    setCurrentSecondary(undefined);
    setCurrentImage(undefined);
    setSearchType(SearchType.Text);
    setCategory('');
    setDetailsResult(undefined);
  }, []);
  const handleSecondaryChange = useCallback((keyword?: IPContent) => {
    setCurrentSecondary(keyword);
    setCurrentImage(undefined);
    setSearchType(SearchType.Text);
    setCategory('');
    setDetailsResult(undefined);
  }, []);
  const handleImageSelect = useCallback((image: IPContent) => {
    setCurrentImage(image);
    setCurrentPrimary(undefined);
    setCurrentSecondary(undefined);
    setSearchType(SearchType.Image);
    setCategory('');
    setDetailsResult(undefined);
  }, []);
  const handleCategoryChange = useCallback((nextCategory: string) => {
    setCategory(nextCategory);
    setDetailsResult(undefined);
  }, []);
  const handleToggle = useCallback(
    (result: UnifiedSearchContent) => {
      if (result.contentId) {
        toggleSelection(
          mapUnifiedMatchesSearchResultToSelectionItem(
            source,
            result,
            searchType,
            responseIpFamilyId,
          ),
        );
      }
    },
    [responseIpFamilyId, searchType, source, toggleSelection],
  );
  const handleToggleAll = useCallback(
    (results: readonly UnifiedSearchContent[], shouldSelect: boolean) => {
      if (shouldSelect) {
        addSelections(
          results.map((result) =>
            mapUnifiedMatchesSearchResultToSelectionItem(
              source,
              result,
              searchType,
              responseIpFamilyId,
            ),
          ),
        );
        return;
      }
      results.forEach((result) => {
        removeSelection(getUnifiedMatchesSearchResultId(source, result));
      });
    },
    [addSelections, removeSelection, responseIpFamilyId, searchType, source],
  );
  const isResultSelected = useCallback(
    (result: UnifiedSearchContent) => isSelected(getUnifiedMatchesSearchResultId(source, result)),
    [isSelected, source],
  );
  const detailsResultIndex = detailsResult
    ? searchResults.findIndex(
        (result) =>
          getUnifiedMatchesSearchResultId(source, result) ===
          getUnifiedMatchesSearchResultId(source, detailsResult),
      )
    : -1;
  const activeDetailsResult =
    detailsResultIndex >= 0 ? searchResults[detailsResultIndex] : undefined;
  const isResultActive = useCallback(
    (result: UnifiedSearchContent) =>
      activeDetailsResult !== undefined &&
      getUnifiedMatchesSearchResultId(source, result) ===
        getUnifiedMatchesSearchResultId(source, activeDetailsResult),
    [activeDetailsResult, source],
  );
  const handleOpenDetails = useCallback((result: UnifiedSearchContent) => {
    setDetailsResult(result);
  }, []);
  const handleCloseDetails = useCallback(() => {
    setDetailsResult(undefined);
  }, []);
  const handlePreviousDetails = useCallback(() => {
    if (detailsResultIndex > 0) {
      setDetailsResult(searchResults[detailsResultIndex - 1]);
    }
  }, [detailsResultIndex, searchResults]);
  const handleNextDetails = useCallback(() => {
    if (detailsResultIndex >= 0 && detailsResultIndex < searchResults.length - 1) {
      setDetailsResult(searchResults[detailsResultIndex + 1]);
    }
  }, [detailsResultIndex, searchResults]);
  const detailsNavigation = useMemo(
    () => ({
      onPrevious: handlePreviousDetails,
      onNext: handleNextDetails,
      canGoPrevious: detailsResultIndex > 0,
      canGoNext: detailsResultIndex >= 0 && detailsResultIndex < searchResults.length - 1,
    }),
    [detailsResultIndex, handleNextDetails, handlePreviousDetails, searchResults.length],
  );
  const handleOpenRowEnforcement = useCallback(
    (selection: UnifiedMatchesSelectionItem) => {
      const result = searchResults.find(
        (candidate) => getUnifiedMatchesSearchResultId(source, candidate) === selection.id,
      );
      if (result) {
        setDetailsResult(result);
      }
      const restoreSnapshot = [...selections];
      clearSelections();
      addSelections([selection]);
      setEnforcementRestoreSnapshot(restoreSnapshot);
      setRowEnforcementTargetId(selection.id);
      setEnforcementSnapshot([selection]);
      scrollRef?.scrollTo(0, 0);
      onWorkflowActiveChange(true);
    },
    [
      addSelections,
      clearSelections,
      onWorkflowActiveChange,
      scrollRef,
      searchResults,
      selections,
      source,
    ],
  );
  const createRowEnforcementAction = useRowEnforcementAction({
    isClaimsAndDisputesEnabled: features?.enableClaimsAndDisputes === true,
    isAccountVerified: account?.status === AccountStatusEnum.Verified,
    isBlockedByFeatureTimeout,
    isBlockedByLicensingResults: Boolean(licensingResults),
    onAction: handleOpenRowEnforcement,
  });
  const getRowSelection = useCallback(
    (result: UnifiedSearchContent) =>
      result.contentId
        ? mapUnifiedMatchesSearchResultToSelectionItem(
            source,
            result,
            searchType,
            responseIpFamilyId,
          )
        : undefined,
    [responseIpFamilyId, searchType, source],
  );
  const getRowEnforcementAction = useCallback(
    (result: UnifiedSearchContent) => createRowEnforcementAction(getRowSelection(result)),
    [createRowEnforcementAction, getRowSelection],
  );
  const handleFetchNextPage = useCallback(() => {
    fetchNextPage().catch(() => undefined);
  }, [fetchNextPage]);
  const handleRetry = useCallback(() => {
    if (isIpFamiliesError) {
      refetchIpFamilies().catch(() => undefined);
    }
    if (isIpContentsError) {
      refetchIpContents().catch(() => undefined);
    }
    if (isSearchError) {
      if (isFetchNextPageError) {
        handleFetchNextPage();
      } else {
        refetchSearch().catch(() => undefined);
      }
    }
  }, [
    handleFetchNextPage,
    isFetchNextPageError,
    isIpContentsError,
    isIpFamiliesError,
    isSearchError,
    refetchIpContents,
    refetchIpFamilies,
    refetchSearch,
  ]);
  const handleOpenImageSelector = useCallback(() => {
    setIsImageSelectorOpen(true);
  }, []);
  const handleClearImage = useCallback(() => {
    setCurrentImage(undefined);
  }, []);
  const handleOpenSelectionReview = useCallback(() => {
    setIsSelectionReviewOpen(true);
  }, []);
  const isEnforcementActionAvailable =
    account?.status === AccountStatusEnum.Verified &&
    !isBlockedByFeatureTimeout &&
    enforcementAvailability.isAvailable;
  const handleOpenEnforcement = useCallback(() => {
    if (!isEnforcementActionAvailable) {
      return;
    }
    setIsSelectionReviewOpen(false);
    setEnforcementSnapshot([...selections]);
    setEnforcementRestoreSnapshot(undefined);
    setRowEnforcementTargetId(undefined);
    scrollRef?.scrollTo(0, 0);
    onWorkflowActiveChange(true);
  }, [isEnforcementActionAvailable, onWorkflowActiveChange, scrollRef, selections]);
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
  const submitAvatarOffers = useCallback(
    (
      items: Parameters<typeof submitAvatarBatchOffers>[1],
      terms: Parameters<typeof submitAvatarBatchOffers>[2],
    ) => submitAvatarBatchOffers(account?.id ?? '', items, terms),
    [account?.id],
  );
  const handleOfferResults = useCallback(() => {
    setIsBulkOfferReviewOpen(false);
  }, []);
  const offerWorkflow = useBulkOfferWorkflow({
    selections,
    licensingResults,
    includeIdempotencyKeys: source === SearchSource.Avatar,
    submitOffers: submitAvatarOffers,
    replaceWithLicensingResults,
    mergeLicensingResults,
    dismissLicensingResults,
    onResults: handleOfferResults,
  });
  const handleOpenBulkOfferReview = useCallback(() => {
    setIsSelectionReviewOpen(false);
    offerWorkflow.resetSubmissionError();
    setIsBulkOfferReviewOpen(true);
  }, [offerWorkflow]);
  const handleBulkOfferReviewOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        offerWorkflow.resetSubmissionError();
      }
      setIsBulkOfferReviewOpen(isOpen);
    },
    [offerWorkflow],
  );
  const replaceWithSingleOfferResults = useCallback(
    (results: readonly UnifiedMatchesOfferResult[]) => setSingleOfferResults(results),
    [],
  );
  const mergeSingleOfferResults = useCallback((results: readonly UnifiedMatchesOfferResult[]) => {
    setSingleOfferResults((current) => {
      if (!current) {
        return results;
      }
      const replacements = new Map(results.map((result) => [result.selection.id, result]));
      return current.map((result) => replacements.get(result.selection.id) ?? result);
    });
  }, []);
  const dismissSingleOfferResults = useCallback(() => {
    setSingleOfferResults(undefined);
  }, []);
  const handleSingleOfferResults = useCallback(
    (results: readonly UnifiedMatchesOfferResult[]) => {
      results.forEach(({ selection, status }) => {
        if (status === UnifiedMatchesOfferResultStatus.Succeeded) {
          removeSelection(selection.id);
        }
      });
      setIsSingleOfferReviewOpen(false);
      setSingleOfferSelection(undefined);
      setDetailsResult(undefined);
    },
    [removeSelection],
  );
  const singleOfferWorkflow = useBulkOfferWorkflow({
    selections: singleOfferSelection ? [singleOfferSelection] : [],
    licensingResults: singleOfferResults,
    includeIdempotencyKeys: true,
    submitOffers: submitAvatarOffers,
    replaceWithLicensingResults: replaceWithSingleOfferResults,
    mergeLicensingResults: mergeSingleOfferResults,
    dismissLicensingResults: dismissSingleOfferResults,
    onResults: handleSingleOfferResults,
  });
  const handleOpenRowLicensing = useCallback(
    (selection: UnifiedMatchesSelectionItem) => {
      const result = searchResults.find(
        (candidate) => getUnifiedMatchesSearchResultId(source, candidate) === selection.id,
      );
      if (result) {
        setDetailsResult(result);
      }
      setSingleOfferSelection(selection);
      singleOfferWorkflow.resetSubmissionError();
      setIsSingleOfferReviewOpen(true);
    },
    [searchResults, singleOfferWorkflow, source],
  );
  const handleSingleOfferReviewOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        singleOfferWorkflow.resetSubmissionError();
        setSingleOfferSelection(undefined);
      }
      setIsSingleOfferReviewOpen(isOpen);
    },
    [singleOfferWorkflow],
  );
  const {
    accountDisabledReason: licensingAccountDisabledReason,
    accountDisabledReasonLink: licensingAccountDisabledReasonLink,
    disabledReason: licensingDisabledReason,
  } = useLicensingDisabledReason(licensingAvailability);
  const licensingDisabledReasonLinks = useMemo(() => {
    const createTrackedLink = (surface: UnifiedMatchesLicensingGuidanceSurface) =>
      licensingAccountDisabledReasonLink
        ? {
            ...licensingAccountDisabledReasonLink,
            onClick: () => {
              logEvent(LicenseManagerClickEvent.UnifiedMatchesLicensingGuidanceLinkClickEvent, {
                surface,
                source,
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
  }, [licensingAccountDisabledReasonLink, logEvent, source]);
  const createRowLicensingAction = useRowLicensingAction({
    accountDisabledReason: licensingAccountDisabledReason,
    accountDisabledReasonLink: licensingDisabledReasonLinks.rowActionBar,
    requiresLicensingTarget: true,
    onAction: handleOpenRowLicensing,
  });
  const getRowActions = useCallback(
    (result: UnifiedSearchContent, isDetailsPanel = false) => {
      const enforcementAction = getRowEnforcementAction(result);
      if (source !== SearchSource.Avatar) {
        return [enforcementAction];
      }
      const licensingAction = createRowLicensingAction(getRowSelection(result));
      return [
        {
          ...licensingAction,
          disabledReasonLink: licensingAccountDisabledReason
            ? isDetailsPanel
              ? licensingDisabledReasonLinks.detailsPanel
              : licensingDisabledReasonLinks.rowActionBar
            : undefined,
        },
        enforcementAction,
      ];
    },
    [
      createRowLicensingAction,
      getRowEnforcementAction,
      getRowSelection,
      licensingAccountDisabledReason,
      licensingDisabledReasonLinks.detailsPanel,
      licensingDisabledReasonLinks.rowActionBar,
      source,
    ],
  );

  const viewSelectionsLabel = tPendingTranslation(
    'View selections',
    'Button that opens a review of all items selected in the current Matches tab.',
    translationKey('Action.ViewSelections', TranslationNamespace.AgreementsManager),
  );
  const offerLicensesLabel = tPendingTranslation(
    'Offer licenses',
    'Button that starts offering licenses to selected matches.',
    translationKey('Action.OfferLicenses', TranslationNamespace.AgreementsManager),
  );
  const gridLabel = translate('Label.Grid');
  const listLabel = translate('Label.List');
  const viewSelectorLabel = tPendingTranslation(
    'Choose result view',
    'Accessible label for choosing between Grid and List match results.',
    translationKey('Label.ResultView', TranslationNamespace.AgreementsManager),
  );
  const viewItems = useMemo<TSegmentedControlIconItem[]>(
    () => [
      {
        value: 'grid',
        icon: 'icon-regular-grid',
        'aria-label': gridLabel,
      },
      {
        value: 'list',
        icon: 'icon-regular-list-bulleted',
        'aria-label': listLabel,
      },
    ],
    [gridLabel, listLabel],
  );
  const handleViewChange = useCallback((value: string) => {
    if (value === 'grid' || value === 'list') {
      setView(value);
    }
  }, []);
  const viewControl = useMemo(
    () => (
      <SegmentedControl
        aria-label={viewSelectorLabel}
        className='shrink-0 !padding-x-none'
        fillBehaviour='Hug'
        fillStyle='Utility'
        items={viewItems}
        onValueChange={handleViewChange}
        size='Medium'
        value={view}
        variant='Icon'
      />
    ),
    [handleViewChange, view, viewItems, viewSelectorLabel],
  );
  const enforcementLabel = translation.translateWithNamespace(
    TranslationNamespace.RightsPortal,
    features?.enableClaimsAndDisputes ? 'Label.SubmitClaim' : 'Action.MatchRemoveItems',
  );
  const actionUnavailableLabel = tPendingTranslation(
    'This action isn’t available yet.',
    'Accessible explanation for why a disabled license-offer or claim action cannot be used yet.',
    translationKey('Error.ActionUnavailable', TranslationNamespace.AgreementsManager),
  );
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
  const enforcementAccountDisabledReason =
    account?.status === AccountStatusEnum.Verified && !isBlockedByFeatureTimeout
      ? undefined
      : actionUnavailableLabel;
  const viewSelectionsAction = useMemo(
    () => ({ label: viewSelectionsLabel, onClick: handleOpenSelectionReview }),
    [handleOpenSelectionReview, viewSelectionsLabel],
  );
  const bulkSelectionLicensingAction = useMemo(
    () =>
      source === SearchSource.Avatar
        ? {
            label: offerLicensesLabel,
            onClick: handleOpenBulkOfferReview,
            disabledReason: licensingDisabledReason,
            disabledReasonLink: licensingDisabledReason
              ? licensingDisabledReasonLinks.bulkSelectionBar
              : undefined,
          }
        : undefined,
    [
      handleOpenBulkOfferReview,
      licensingDisabledReason,
      licensingDisabledReasonLinks.bulkSelectionBar,
      offerLicensesLabel,
      source,
    ],
  );
  const selectionReviewLicensingAction = useMemo(
    () =>
      bulkSelectionLicensingAction
        ? {
            ...bulkSelectionLicensingAction,
            disabledReasonLink: licensingDisabledReason
              ? licensingDisabledReasonLinks.selectionReviewSheet
              : undefined,
          }
        : undefined,
    [
      bulkSelectionLicensingAction,
      licensingDisabledReason,
      licensingDisabledReasonLinks.selectionReviewSheet,
    ],
  );
  const enforcementReviewAction = useMemo(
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

  if (!translationReady || !account) {
    return <UnifiedMatchesSearchState isLoading />;
  }

  if (enforcementSnapshot) {
    return (
      <MatchItemEnforcementBridge
        selectionsSnapshot={enforcementSnapshot}
        restoreSelectionsSnapshot={enforcementRestoreSnapshot}
        isClaimsAndDisputesEnabled={features?.enableClaimsAndDisputes ?? false}
        onBack={handleEnforcementBack}
        onSuccess={handleEnforcementSuccess}
      />
    );
  }

  const searchInputsRequiredTitle = translate('Heading.SearchNudge');
  const searchInputsRequiredDescription = tPendingTranslation(
    'Select an IP Family and at least one IP content to see results.',
    'Instructions shown before searching Avatar or Development matches.',
    translationKey('Description.SearchInputsRequired', TranslationNamespace.AgreementsManager),
  );
  const tryAnotherSearchDescription = translate('Description.NoResults');
  const hasTopLevelSearchError =
    ipFamiliesQuery.isError ||
    ipContentsQuery.isError ||
    (searchResponse.isError &&
      (!searchResponse.isFetchNextPageError || searchResults.length === 0));

  let resultContent;
  if (
    ipFamiliesQuery.isLoading ||
    (selectedIpFamilyId && ipContentsQuery.isLoading) ||
    (ipContentIds.length > 0 && searchResponse.isFetching && searchResults.length === 0)
  ) {
    resultContent = <UnifiedMatchesSearchState isLoading />;
  } else if (hasTopLevelSearchError) {
    resultContent = (
      <UnifiedMatchesSearchState
        title={translate('Heading.GenericError')}
        description={translate('Response.TryAgainLater')}
        onRetry={handleRetry}
      />
    );
  } else if (ipFamilies.length === 0) {
    resultContent = (
      <UnifiedMatchesSearchState
        title={translate('Heading.NoIpFamily')}
        description={translate('Description.MatchesNoIPLibrary')}
      />
    );
  } else if (!selectedIpFamilyId) {
    resultContent = (
      <UnifiedMatchesSearchState
        title={searchInputsRequiredTitle}
        description={searchInputsRequiredDescription}
      />
    );
  } else if (approvedIpContentCount === 0) {
    resultContent = (
      <UnifiedMatchesSearchState
        title={translate('Heading.NoApprovedIPContent')}
        description={translate('Description.NoApprovedIPContent')}
      />
    );
  } else if (primaryKeywords.length === 0 && approvedImages.length === 0) {
    resultContent = (
      <UnifiedMatchesSearchState
        title={tPendingTranslation(
          'No searchable IP content',
          'Heading shown when an IP Family cannot be used to search for matches.',
          translationKey('Heading.NoSearchableIpContent', TranslationNamespace.AgreementsManager),
        )}
        description={tPendingTranslation(
          'This IP Family doesn’t have a Primary keyword or image available for search.',
          'Explanation shown when an IP Family has no content that can start a match search.',
          translationKey(
            'Description.NoSearchableIpContent',
            TranslationNamespace.AgreementsManager,
          ),
        )}
      />
    );
  } else if (ipContentIds.length === 0) {
    resultContent = (
      <UnifiedMatchesSearchState
        title={searchInputsRequiredTitle}
        description={searchInputsRequiredDescription}
      />
    );
  } else if (searchResults.length === 0) {
    resultContent = (
      <UnifiedMatchesSearchState
        title={translate('Heading.NoResults')}
        description={tryAnotherSearchDescription}
      />
    );
  } else {
    const resultProps = {
      results: searchResults,
      source,
      hasNextPage: isActive && searchResponse.hasNextPage,
      isFetchingNextPage: searchResponse.isFetchingNextPage,
      isFetchNextPageError: searchResponse.isFetchNextPageError,
      fetchNextPage: handleFetchNextPage,
      isSelected: isResultSelected,
      onToggle: handleToggle,
    };
    resultContent =
      view === 'list' ? (
        <SearchResultList
          {...resultProps}
          isActive={isResultActive}
          isSelectionLimitReached={selections.length >= MAX_ENFORCEMENT_SELECTIONS}
          onToggleAll={handleToggleAll}
          onActivate={handleOpenDetails}
          getRowActions={getRowActions}
        />
      ) : (
        <UnifiedMatchesSearchResultGrid {...resultProps} />
      );
  }

  return (
    <div
      className='flex flex-col gap-small [--unified-matches-selection-bar-height:0px]'
      data-unified-matches-sticky-scope>
      {isBlockedByFeatureTimeout && intervention ? (
        <ClaimCreationRestrictionBanner intervention={intervention} />
      ) : null}
      <UnifiedMatchesSearchControls
        source={source}
        viewControl={viewControl}
        searchType={searchType}
        ipFamilies={ipFamilies}
        selectedIpFamilyId={selectedIpFamilyId}
        primaryKeywords={primaryKeywords}
        secondaryKeywords={secondaryKeywords}
        currentPrimary={currentPrimary}
        currentSecondary={currentSecondary}
        currentImage={currentImage}
        hasApprovedImages={approvedImages.length > 0}
        category={category}
        onIpFamilyChange={handleIpFamilyChange}
        onPrimaryChange={handlePrimaryChange}
        onSecondaryChange={handleSecondaryChange}
        onOpenImageSelector={handleOpenImageSelector}
        onClearImage={handleClearImage}
        onCategoryChange={handleCategoryChange}
      />
      {licensingResults || singleOfferResults ? null : (
        <UnifiedMatchesSelectionBar
          hasTopMargin={false}
          viewSelectionsAction={viewSelectionsAction}
          viewSelectionsButtonRef={viewSelectionsButtonRef}
          licensingAction={bulkSelectionLicensingAction}
          enforcementAction={enforcementReviewAction}
        />
      )}
      <span className='[display:contents]'>{resultContent}</span>
      {isActive && source === SearchSource.Avatar && licensingResults ? (
        <UnifiedMatchesOfferSummary
          results={licensingResults}
          retryingSelectionIds={offerWorkflow.retryingSelectionIds}
          hasRetryError={offerWorkflow.hasRetryError}
          onRetry={offerWorkflow.retry}
          onDismiss={offerWorkflow.dismiss}
        />
      ) : null}
      {isActive && source === SearchSource.Avatar && singleOfferResults ? (
        <UnifiedMatchesOfferSummary
          results={singleOfferResults}
          retryingSelectionIds={singleOfferWorkflow.retryingSelectionIds}
          hasRetryError={singleOfferWorkflow.hasRetryError}
          onRetry={singleOfferWorkflow.retry}
          onDismiss={singleOfferWorkflow.dismiss}
        />
      ) : null}
      {source === SearchSource.Avatar ? (
        <AvatarBulkOfferReviewSheet
          isOpen={isBulkOfferReviewOpen}
          selections={selections}
          ipFamilyName={licensingIpFamilyName}
          licenses={licensesQuery.data}
          isLoadingLicenses={licensesQuery.isPending}
          hasLicenseLoadError={licensesQuery.isError}
          isSubmitting={offerWorkflow.isSubmitting}
          hasSubmissionError={offerWorkflow.hasSubmissionError}
          onOpenChange={handleBulkOfferReviewOpenChange}
          onSubmit={offerWorkflow.submit}
        />
      ) : null}
      {source === SearchSource.Avatar ? (
        <AvatarBulkOfferReviewSheet
          isOpen={isSingleOfferReviewOpen}
          selections={singleOfferSelection ? [singleOfferSelection] : []}
          ipFamilyName={licensingIpFamilyName}
          licenses={licensesQuery.data}
          isLoadingLicenses={licensesQuery.isPending}
          hasLicenseLoadError={licensesQuery.isError}
          isSubmitting={singleOfferWorkflow.isSubmitting}
          hasSubmissionError={singleOfferWorkflow.hasSubmissionError}
          onOpenChange={handleSingleOfferReviewOpenChange}
          onSubmit={singleOfferWorkflow.submit}
        />
      ) : null}
      <MatchItemDetailsPanel
        result={isSingleOfferReviewOpen ? undefined : activeDetailsResult}
        source={source}
        ipFamilyName={selectedIpFamilyName}
        navigation={detailsNavigation}
        actions={
          activeDetailsResult ? (
            <MatchRowActionButtons
              actions={getRowActions(activeDetailsResult, true)}
              size='Medium'
            />
          ) : undefined
        }
        onClose={handleCloseDetails}
      />
      <UnifiedMatchesSelectionReviewSheet
        isOpen={isSelectionReviewOpen}
        licensingAction={selectionReviewLicensingAction}
        enforcementAction={enforcementReviewAction}
        returnFocusRef={viewSelectionsButtonRef}
        onOpenChange={setIsSelectionReviewOpen}
      />
      {isImageSelectorOpen ? (
        <UnifiedMatchesImageSelectorDialog
          isOpen
          images={approvedImages}
          ipFamilyName={selectedIpFamilyName}
          onOpenChange={setIsImageSelectorOpen}
          onSelect={handleImageSelect}
        />
      ) : null}
    </div>
  );
};

export default withTranslation(UnifiedMatchesItemSearchTab, [
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.AssetTypes,
  TranslationNamespace.GameLocalizationTranslators,
  TranslationNamespace.Creations,
  TranslationNamespace.DeveloperItem,
  TranslationNamespace.Error,
  TranslationNamespace.RightsPortal,
  TranslationNamespace.Navigation,
  TranslationNamespace.Taxonomy,
]);
