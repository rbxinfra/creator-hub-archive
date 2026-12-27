import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import type {
  AgreementCandidateResponse,
  AgreementResponse,
  CreatorEarningsBucket,
} from '@rbx/client-content-licensing-api/v1';
import type { UniverseContentMaturity } from '@rbx/client-content-licensing-api/v1';
import {
  AgreementCandidateIndexSortBy,
  AgreementCandidateIndexSortDirection,
  AgreementCandidateType,
  AvatarCategory,
} from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { makeStyles, CircularProgress, Button, FilterListIcon } from '@rbx/ui';
import GridListViewToggle, {
  type GridListView,
} from '@modules/licenses/components/GridListViewToggle';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import type { DisabledActionTooltipLink } from '../../../components/DisabledActionTooltip';
import IpLoadError from '../../../components/error/IpLoadError';
import { useIpFamiliesQuery } from '../../../ipFamilies/hooks/ipFamily';
import { IP_FAMILY_CREATE_HREF } from '../../../ipFamilies/urls';
import {
  LicenseManagerApiVitalsEvent,
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
  useLicenseManagerLoggerLogOnce,
} from '../../utils/logger';
import {
  markMatchCandidateIgnored,
  useMatchesQuery,
  type MatchesCandidatesRequestMetrics,
} from '../hooks/useMatchesQuery';
import CollectibleCategoryFilter, {
  CollectibleCategoryFilterValue,
} from './CollectibleCategoryFilter';
import CollectibleMatchDetailsPanelContent from './CollectibleMatchDetailsPanelContent';
import CollectibleMatchesGrid from './CollectibleMatchesGrid';
import CollectibleMatchesSortChip, {
  type CollectibleMatchesSort,
} from './CollectibleMatchesSortChip';
import CollectibleMatchesTable from './CollectibleMatchesTable';
import CollectibleMatchOfferPanelContent from './CollectibleMatchOfferPanelContent';
import CollectiblePriceFilterChip, {
  type CollectiblePriceRange,
} from './CollectiblePriceFilterChip';
import ContentMaturityFilterChip from './ContentMaturityFilterChip';
import CreatorEarningsBucketFilterChip from './CreatorEarningsBucketFilterChip';
import DauRangeFilterChip, { DauRange } from './DauRangeFilterChip';
import IpFamilyFilterChip from './IpFamilyFilterChip';
import LifetimeVisitsRangeFilterChip, {
  LifetimeVisitsRange,
} from './LifetimeVisitsRangeFilterChip';
import MatchCandidateOfferStatusFilterChip, {
  MatchCandidateOfferStatusFilter,
} from './MatchCandidateOfferStatusFilterChip';
import MatchDetailsPanelContent from './MatchDetailsPanelContent';
import MatchesFilterPanel from './MatchesFilterPanel';
import MatchesFilterPanelContent from './MatchesFilterPanelContent';
import MatchesSidePanel from './MatchesSidePanel';
import type { MatchesSidePanelDismissReason } from './MatchesSidePanel';
import MatchOfferPanelContent from './MatchOfferPanelContent';
import type {
  MatchDetailsPanelNavigation,
  MatchPanelAgreementStatus,
  MatchPanelState,
} from './matchPanelTypes';
import NoMatchesContent from './NoMatchesContent';
import NoMatchesWithFiltersContent from './NoMatchesWithFiltersContent';
import UniverseMatchesTable from './UniverseMatchesTable';
import type {
  GetUniverseMatchDetailsAction,
  UniverseMatchesBulkSelection,
  UniverseMatchesBulkSelectionRow,
  UniverseMatchesTableProps,
} from './UniverseMatchesTable';

enum MatchPanelView {
  None = 'none',
  Details = 'matchDetails',
  Offer = 'agreement',
}

const useStyles = makeStyles()((theme) => ({
  loading: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: 200,
  },
  mockAlert: {
    marginTop: theme.spacing(2),
  },
  filtersContainer: {
    marginBottom: theme.spacing(1.5),
    minHeight: theme.spacing(5.5),
    display: 'flex',
    gap: theme.spacing(1),
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  filtersContainerWithTableSelectionBar: {
    marginBottom: 0,
    minHeight: 'auto',
  },
  filterButtonContainer: {
    marginLeft: 'auto',
    display: 'flex',
    gap: theme.spacing(1),
  },
  filterButtonRoot: {
    fontWeight: theme.typography.body1.fontWeight,
    borderColor: theme.palette.surface.outline,
  },
}));

const NoIpFamiliesContent = () => {
  const { translate } = useTranslation();
  return (
    <EmptyStateBorder>
      <EmptyState
        title={translate('Label.NoMatchesFound')}
        size='small'
        description={translate('Description.MatchesNoIPLibrary')}>
        <Button
          component={Link}
          href={IP_FAMILY_CREATE_HREF}
          color='primaryBrand'
          variant='contained'>
          {translate('Action.CreateIpFamily')}
        </Button>
      </EmptyState>
    </EmptyStateBorder>
  );
};

interface MatchesProps {
  openDialog?: () => void;
  maxManualRequestsLimit?: number;
  candidateType?: AgreementCandidateType;
  collectibleMatchesView?: GridListView;
  onCollectibleMatchesViewChange?: (view: GridListView) => void;
  universeBulkSelection?: UniverseMatchesBulkSelection;
  universeMatchesTableComponent?: React.ComponentType<UniverseMatchesTableProps>;
  renderUniverseRowActions?: (
    row: UniverseMatchesBulkSelectionRow,
    openDetails: () => void,
    openOffer: () => void,
  ) => React.ReactNode;
  getUniverseMatchDetailsAction?: GetUniverseMatchDetailsAction;
  areSidePanelsSuspended?: boolean;
  matchDetailsRequest?: { candidate: AgreementCandidateResponse };
  onSingleOfferSuccess?: (
    row: UniverseMatchesBulkSelectionRow,
    agreement: AgreementResponse,
  ) => void;
  offerLicenseDisabledReason?: string;
  offerLicenseDisabledReasonLink?: DisabledActionTooltipLink;
  allowIgnoreMatch?: boolean;
  loadAgreementStatuses?: boolean;
  tableSelectionBar?: React.ReactNode;
  bulkPromotedCandidateIds?: readonly string[];
  hiddenCandidateIds?: readonly string[];
}

interface MatchesFilters {
  ipFamilyId?: string;
  dauRange?: DauRange;
  lifetimeVisitsRange?: LifetimeVisitsRange;
  contentMaturities: UniverseContentMaturity[];
  offerStatusFilter?: MatchCandidateOfferStatusFilter;
  collectiblePriceRange: CollectiblePriceRange;
  creatorEarningsBucket?: CreatorEarningsBucket;
  collectibleCategory: CollectibleCategoryFilterValue;
}

interface MatchesSort {
  sortBy?: AgreementCandidateIndexSortBy;
  sortDirection: AgreementCandidateIndexSortDirection;
}

type MatchesTableAnalyticsContext = {
  candidateType: AgreementCandidateType;
  hasIpFamilyFilter: boolean;
  dauRangeFilter: string;
  lifetimeVisitsRangeFilter: string;
  contentMaturityFilters: string;
  offerStatusFilter: string;
  avatarCategoryFilter?: string;
  creatorEarningsBucketFilter?: string;
  priceMinFilter?: string;
  priceMaxFilter?: string;
  sortBy: string;
  sortDirection: string;
  activeFilterCount: number;
};

const getMatchesTableAnalyticsContext = (
  filters: MatchesFilters,
  sort: MatchesSort,
  candidateType: AgreementCandidateType,
): MatchesTableAnalyticsContext => {
  const isCollectible = candidateType === AgreementCandidateType.Collectible;
  const hasDauRangeFilter =
    !isCollectible && filters.dauRange != null && filters.dauRange !== DauRange.All;
  const hasLifetimeVisitsRangeFilter =
    !isCollectible &&
    filters.lifetimeVisitsRange != null &&
    filters.lifetimeVisitsRange !== LifetimeVisitsRange.All;
  const hasOfferStatusFilter =
    !isCollectible &&
    filters.offerStatusFilter != null &&
    filters.offerStatusFilter !== MatchCandidateOfferStatusFilter.All;
  const hasIpFamilyFilter = Boolean(filters.ipFamilyId);
  const hasContentMaturityFilters = !isCollectible && filters.contentMaturities.length > 0;
  const hasAvatarCategoryFilter =
    isCollectible && filters.collectibleCategory !== CollectibleCategoryFilterValue.All;
  const hasCreatorEarningsFilter = isCollectible && filters.creatorEarningsBucket !== undefined;
  const hasPriceFilter =
    isCollectible &&
    (filters.collectiblePriceRange.min !== undefined ||
      filters.collectiblePriceRange.max !== undefined);
  const hasSort = sort.sortBy !== undefined;

  return {
    candidateType,
    hasIpFamilyFilter,
    dauRangeFilter: hasDauRangeFilter ? String(filters.dauRange) : 'All',
    lifetimeVisitsRangeFilter: hasLifetimeVisitsRangeFilter
      ? String(filters.lifetimeVisitsRange)
      : 'All',
    contentMaturityFilters: hasContentMaturityFilters
      ? [...filters.contentMaturities].sort().join('|')
      : 'All',
    offerStatusFilter: hasOfferStatusFilter ? String(filters.offerStatusFilter) : 'All',
    ...(isCollectible
      ? {
          avatarCategoryFilter: hasAvatarCategoryFilter
            ? filters.collectibleCategory
            : CollectibleCategoryFilterValue.All,
          creatorEarningsBucketFilter: hasCreatorEarningsFilter
            ? String(filters.creatorEarningsBucket)
            : 'All',
          priceMinFilter:
            hasPriceFilter && filters.collectiblePriceRange.min !== undefined
              ? String(filters.collectiblePriceRange.min)
              : 'None',
          priceMaxFilter:
            hasPriceFilter && filters.collectiblePriceRange.max !== undefined
              ? String(filters.collectiblePriceRange.max)
              : 'None',
        }
      : {}),
    sortBy: hasSort ? String(sort.sortBy) : 'None',
    sortDirection: hasSort ? sort.sortDirection : 'None',
    activeFilterCount: [
      hasIpFamilyFilter,
      hasDauRangeFilter,
      hasLifetimeVisitsRangeFilter,
      hasContentMaturityFilters,
      hasOfferStatusFilter,
      hasAvatarCategoryFilter,
      hasCreatorEarningsFilter,
      hasPriceFilter,
    ].filter(Boolean).length,
  };
};

const serializeMatchesTableAnalyticsContext = (context: MatchesTableAnalyticsContext): string =>
  JSON.stringify(context);

const isAvatarCategoryKey = (value: string): value is keyof typeof AvatarCategory =>
  Object.hasOwn(AvatarCategory, value);

const convertCollectibleCategoryToAvatarCategories = (
  value: CollectibleCategoryFilterValue,
): AvatarCategory[] | undefined => {
  if (value === CollectibleCategoryFilterValue.All || !isAvatarCategoryKey(value)) {
    return undefined;
  }

  return [AvatarCategory[value]];
};

const Matches: React.FC<MatchesProps> = ({
  maxManualRequestsLimit,
  openDialog,
  candidateType,
  collectibleMatchesView: controlledCollectibleMatchesView,
  onCollectibleMatchesViewChange,
  universeBulkSelection,
  universeMatchesTableComponent: UniverseMatchesTableComponent = UniverseMatchesTable,
  renderUniverseRowActions,
  getUniverseMatchDetailsAction,
  areSidePanelsSuspended = false,
  matchDetailsRequest,
  onSingleOfferSuccess,
  offerLicenseDisabledReason,
  offerLicenseDisabledReasonLink,
  allowIgnoreMatch,
  loadAgreementStatuses,
  tableSelectionBar,
  bulkPromotedCandidateIds,
  hiddenCandidateIds,
}) => {
  const { classes, cx } = useStyles();
  const { translate } = useTranslation();
  const { logEvent } = useLicenseManagerLogger();
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const queryClient = useQueryClient();
  const isCollectibleMatchesRequest = candidateType === AgreementCandidateType.Collectible;
  const analyticsCandidateType = candidateType ?? AgreementCandidateType.Universe;
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const [filters, setFilters] = useState<MatchesFilters>({
    ipFamilyId: undefined,
    dauRange: undefined,
    lifetimeVisitsRange: undefined,
    contentMaturities: [],
    offerStatusFilter: undefined,
    collectiblePriceRange: {},
    creatorEarningsBucket: undefined,
    collectibleCategory: CollectibleCategoryFilterValue.All,
  });
  const filtersRef = useRef(filters);
  const [sort, setSort] = useState<MatchesSort>(() =>
    isCollectibleMatchesRequest
      ? {
          sortBy: AgreementCandidateIndexSortBy.DiscoveredAt,
          sortDirection: AgreementCandidateIndexSortDirection.Desc,
        }
      : {
          sortBy: undefined,
          sortDirection: AgreementCandidateIndexSortDirection.Asc,
        },
  );
  const sortRef = useRef(sort);
  const analyticsContext = useMemo(
    () => getMatchesTableAnalyticsContext(filters, sort, analyticsCandidateType),
    [analyticsCandidateType, filters, sort],
  );
  const analyticsContextDedupeKey = serializeMatchesTableAnalyticsContext(analyticsContext);
  const handleMatchesRequestCompleted = useCallback(
    (metrics: MatchesCandidatesRequestMetrics) => {
      logEvent(LicenseManagerApiVitalsEvent.MatchesCandidatesRequestCompleted, {
        ...metrics,
      });
    },
    [logEvent],
  );

  const [selectedCandidate, setSelectedCandidate] = useState<
    AgreementCandidateResponse | undefined
  >(undefined);
  const [lastSelectedCandidateFromMatches, setLastSelectedCandidateFromMatches] = useState<
    AgreementCandidateResponse | undefined
  >(undefined);
  const [internalCollectibleMatchesView, setInternalCollectibleMatchesView] =
    useState<GridListView>('grid');
  const collectibleMatchesView = controlledCollectibleMatchesView ?? internalCollectibleMatchesView;
  const setCollectibleMatchesView =
    onCollectibleMatchesViewChange ?? setInternalCollectibleMatchesView;

  const [currentMatchPanelView, setCurrentMatchPanelView] = useState<MatchPanelView>(
    MatchPanelView.None,
  );
  const [handledMatchDetailsRequest, setHandledMatchDetailsRequest] = useState(matchDetailsRequest);
  if (matchDetailsRequest !== handledMatchDetailsRequest) {
    setHandledMatchDetailsRequest(matchDetailsRequest);
    if (matchDetailsRequest) {
      setSelectedCandidate(matchDetailsRequest.candidate);
      setCurrentMatchPanelView(MatchPanelView.Details);
    }
  }
  const [handledBulkPromotedCandidateIds, setHandledBulkPromotedCandidateIds] =
    useState(bulkPromotedCandidateIds);
  if (bulkPromotedCandidateIds !== handledBulkPromotedCandidateIds) {
    setHandledBulkPromotedCandidateIds(bulkPromotedCandidateIds);
    if (selectedCandidate?.id && bulkPromotedCandidateIds?.includes(selectedCandidate.id)) {
      setCurrentMatchPanelView(MatchPanelView.None);
    }
  }
  const panelOpenedAtRef = useRef<number | null>(null);
  const offerPanelOpenedAtRef = useRef<number | null>(null);
  const panelNavigationCountRef = useRef(0);
  const panelStateRef = useRef<MatchPanelState>('loading');
  const singleOfferRowRef = useRef<UniverseMatchesBulkSelectionRow | undefined>(undefined);
  const lastImpressedCollectibleMatchesViewRef = useRef<GridListView | null>(null);

  const ipFamiliesReq = useIpFamiliesQuery();
  const candidatesQuery = useMatchesQuery({
    pageSize: 50,
    ipFamilyId: filters.ipFamilyId,
    dauRange: isCollectibleMatchesRequest ? undefined : filters.dauRange,
    lifetimeVisitsRange: isCollectibleMatchesRequest ? undefined : filters.lifetimeVisitsRange,
    contentMaturityRatings:
      isCollectibleMatchesRequest || filters.contentMaturities.length === 0
        ? undefined
        : filters.contentMaturities,
    offerStatusFilter: isCollectibleMatchesRequest ? undefined : filters.offerStatusFilter,
    sortBy: sort.sortBy,
    sortDirection: sort.sortBy !== undefined ? sort.sortDirection : undefined,
    candidateType,
    creatorEarningsBucket: isCollectibleMatchesRequest ? filters.creatorEarningsBucket : undefined,
    avatarCategories: isCollectibleMatchesRequest
      ? convertCollectibleCategoryToAvatarCategories(filters.collectibleCategory)
      : undefined,
    priceMin: isCollectibleMatchesRequest ? filters.collectiblePriceRange.min : undefined,
    priceMax: isCollectibleMatchesRequest ? filters.collectiblePriceRange.max : undefined,
    loadAgreementStatuses: loadAgreementStatuses ?? offerLicenseDisabledReason === undefined,
    onRequestCompleted: handleMatchesRequestCompleted,
  });

  const { allAgreementCandidates: loadedAgreementCandidates, agreementStatusesColumn } =
    candidatesQuery;
  const allAgreementCandidates = useMemo(() => {
    if (!hiddenCandidateIds?.length) {
      return loadedAgreementCandidates;
    }
    const hiddenCandidateIdSet = new Set(hiddenCandidateIds);
    return loadedAgreementCandidates.filter(
      ({ id }) => id == null || !hiddenCandidateIdSet.has(id),
    );
  }, [hiddenCandidateIds, loadedAgreementCandidates]);
  const selectedCandidateInMatches = useMemo(() => {
    if (!selectedCandidate?.id) {
      return undefined;
    }
    return allAgreementCandidates.find(({ id }) => id === selectedCandidate.id);
  }, [allAgreementCandidates, selectedCandidate]);
  if (
    selectedCandidateInMatches &&
    selectedCandidateInMatches !== lastSelectedCandidateFromMatches
  ) {
    setLastSelectedCandidateFromMatches(selectedCandidateInMatches);
  }
  const selectedCandidateFromMatches =
    selectedCandidateInMatches ??
    (lastSelectedCandidateFromMatches?.id === selectedCandidate?.id
      ? lastSelectedCandidateFromMatches
      : selectedCandidate);
  const isMatchPanelOpen = currentMatchPanelView !== MatchPanelView.None;
  const isSidePanelOpen = isMatchPanelOpen || filterDrawerOpen;

  const matchPanelAgreementStatus = useMemo((): MatchPanelAgreementStatus | undefined => {
    if (!selectedCandidateFromMatches?.agreementId) {
      return undefined;
    }
    const col = agreementStatusesColumn;
    if (!col) {
      return undefined;
    }
    const aid = selectedCandidateFromMatches.agreementId;
    return {
      status: col.statusByAgreementId?.[aid],
      rowError: col.errorsByAgreementId?.[aid],
      isPending: col.isPending,
      isError: col.isError,
    };
  }, [selectedCandidateFromMatches, agreementStatusesColumn]);

  const hasActiveFilters =
    Boolean(filters.ipFamilyId) ||
    (isCollectibleMatchesRequest
      ? filters.collectibleCategory !== CollectibleCategoryFilterValue.All ||
        filters.creatorEarningsBucket !== undefined ||
        filters.collectiblePriceRange.min !== undefined ||
        filters.collectiblePriceRange.max !== undefined
      : filters.dauRange != null ||
        filters.lifetimeVisitsRange != null ||
        filters.contentMaturities.length > 0 ||
        filters.offerStatusFilter != null);
  const hasNoMatches = allAgreementCandidates.length === 0 && !candidatesQuery.hasNextPage;
  const hasNoIpFamilies = ipFamiliesReq.data?.ipFamilies.length === 0;
  const showCollectibleViewToggle =
    isCollectibleMatchesRequest && candidatesQuery.isSuccess && !hasNoMatches;

  const handleIpFamilyFilterChange = (selectedId: string | undefined) => {
    const nextFilters = { ...filtersRef.current, ipFamilyId: selectedId };
    filtersRef.current = nextFilters;
    logEvent(
      LicenseManagerClickEvent.MatchesTableIpFamilyFilterClickEvent,
      getMatchesTableAnalyticsContext(nextFilters, sortRef.current, analyticsCandidateType),
    );
    setFilters(nextFilters);
  };

  const handleDauRangeChange = (range: DauRange | undefined) => {
    const nextFilters = { ...filtersRef.current, dauRange: range };
    filtersRef.current = nextFilters;
    logEvent(
      LicenseManagerClickEvent.MatchesTableDauRangeFilterClickEvent,
      getMatchesTableAnalyticsContext(nextFilters, sortRef.current, analyticsCandidateType),
    );
    setFilters(nextFilters);
  };

  const handleLifetimeVisitsRangeChange = (range: LifetimeVisitsRange | undefined) => {
    const nextFilters = { ...filtersRef.current, lifetimeVisitsRange: range };
    filtersRef.current = nextFilters;
    logEvent(
      LicenseManagerClickEvent.MatchesTableLifetimeVisitsRangeFilterClickEvent,
      getMatchesTableAnalyticsContext(nextFilters, sortRef.current, analyticsCandidateType),
    );
    setFilters(nextFilters);
  };

  const handleContentMaturityChange = (ratings: UniverseContentMaturity[]) => {
    const nextFilters = { ...filtersRef.current, contentMaturities: ratings };
    filtersRef.current = nextFilters;
    logEvent(
      LicenseManagerClickEvent.MatchesTableContentMaturityFilterClickEvent,
      getMatchesTableAnalyticsContext(nextFilters, sortRef.current, analyticsCandidateType),
    );
    setFilters(nextFilters);
  };

  const handleOfferStatusFilterChange = (value: MatchCandidateOfferStatusFilter | undefined) => {
    const nextFilters = { ...filtersRef.current, offerStatusFilter: value };
    filtersRef.current = nextFilters;
    logEvent(
      LicenseManagerClickEvent.MatchesTableMatchCandidateStatusFilterClickEvent,
      getMatchesTableAnalyticsContext(nextFilters, sortRef.current, analyticsCandidateType),
    );
    setFilters(nextFilters);
  };

  const handleCollectiblePriceRangeChange = (value: CollectiblePriceRange) => {
    const nextFilters = { ...filtersRef.current, collectiblePriceRange: value };
    filtersRef.current = nextFilters;
    logEvent(
      LicenseManagerClickEvent.MatchesTablePriceFilterClickEvent,
      getMatchesTableAnalyticsContext(nextFilters, sortRef.current, analyticsCandidateType),
    );
    setFilters(nextFilters);
  };

  const handleCreatorEarningsBucketChange = (value: CreatorEarningsBucket | undefined) => {
    const nextFilters = { ...filtersRef.current, creatorEarningsBucket: value };
    filtersRef.current = nextFilters;
    logEvent(
      LicenseManagerClickEvent.MatchesTableCreatorEarningsFilterClickEvent,
      getMatchesTableAnalyticsContext(nextFilters, sortRef.current, analyticsCandidateType),
    );
    setFilters(nextFilters);
  };

  const handleCollectibleCategoryChange = (value: CollectibleCategoryFilterValue) => {
    const nextFilters = { ...filtersRef.current, collectibleCategory: value };
    filtersRef.current = nextFilters;
    logEvent(
      LicenseManagerClickEvent.MatchesTableAvatarCategoryFilterClickEvent,
      getMatchesTableAnalyticsContext(nextFilters, sortRef.current, analyticsCandidateType),
    );
    setFilters(nextFilters);
  };

  const handleCollectibleSortChange = useCallback(
    (value: CollectibleMatchesSort) => {
      const nextSort: MatchesSort = value;
      sortRef.current = nextSort;
      logEvent(
        LicenseManagerClickEvent.MatchesTableSortClickEvent,
        getMatchesTableAnalyticsContext(filtersRef.current, nextSort, analyticsCandidateType),
      );
      setSort(nextSort);
    },
    [analyticsCandidateType, logEvent],
  );

  const handleSort = useCallback(
    (sortBy: AgreementCandidateIndexSortBy) => {
      const previousSort = sortRef.current;
      const nextSort: MatchesSort = {
        sortBy,
        sortDirection:
          previousSort.sortBy === sortBy &&
          previousSort.sortDirection === AgreementCandidateIndexSortDirection.Asc
            ? AgreementCandidateIndexSortDirection.Desc
            : AgreementCandidateIndexSortDirection.Asc,
      };
      sortRef.current = nextSort;
      logEvent(
        LicenseManagerClickEvent.MatchesTableSortClickEvent,
        getMatchesTableAnalyticsContext(filtersRef.current, nextSort, analyticsCandidateType),
      );
      setSort(nextSort);
    },
    [analyticsCandidateType, logEvent],
  );

  const handleResetFilters = () => {
    logEvent(LicenseManagerClickEvent.MatchesTableClearFiltersClickEvent, {
      ...analyticsContext,
      action: 'clear',
    });
    const resetFilters: MatchesFilters = {
      ipFamilyId: undefined,
      dauRange: undefined,
      lifetimeVisitsRange: undefined,
      contentMaturities: [],
      offerStatusFilter: undefined,
      collectiblePriceRange: {},
      creatorEarningsBucket: undefined,
      collectibleCategory: CollectibleCategoryFilterValue.All,
    };
    filtersRef.current = resetFilters;
    setFilters(resetFilters);
  };

  const handleLoadMore = useCallback(() => {
    logEvent(LicenseManagerClickEvent.MatchesTableLoadMoreClickEvent, {
      ...analyticsContext,
      ...(isCollectibleMatchesRequest ? { sourceView: collectibleMatchesView } : {}),
      loadedResultCount: allAgreementCandidates.length,
      hasNextPage: candidatesQuery.hasNextPage ?? false,
    });
  }, [
    allAgreementCandidates.length,
    analyticsContext,
    candidatesQuery.hasNextPage,
    collectibleMatchesView,
    isCollectibleMatchesRequest,
    logEvent,
  ]);

  const handleCollectibleMatchesViewChange = useCallback(
    (selectedView: GridListView) => {
      if (selectedView === collectibleMatchesView) {
        return;
      }
      logEvent(LicenseManagerClickEvent.MatchesBrowseViewToggleClickEvent, {
        candidateType: AgreementCandidateType.Collectible,
        previousView: collectibleMatchesView,
        selectedView,
        loadedResultCount: allAgreementCandidates.length,
        hasNextPage: candidatesQuery.hasNextPage ?? false,
      });
      setCollectibleMatchesView(selectedView);
    },
    [
      allAgreementCandidates.length,
      candidatesQuery.hasNextPage,
      collectibleMatchesView,
      logEvent,
      setCollectibleMatchesView,
    ],
  );

  const handleSelectCandidate = useCallback(
    (candidate: AgreementCandidateResponse) => {
      const candidateId = candidate.id;
      if (candidateId) {
        logEvent(LicenseManagerClickEvent.ViewAgreementCandidateClickEvent, {
          candidate: candidateId,
          ...analyticsContext,
          ...(isCollectibleMatchesRequest ? { sourceView: collectibleMatchesView } : {}),
          rowPosition:
            allAgreementCandidates.findIndex(
              (agreementCandidate) => agreementCandidate.id === candidateId,
            ) + 1,
        });
      }
      setFilterDrawerOpen(false);
      panelOpenedAtRef.current = Date.now();
      panelNavigationCountRef.current = 0;
      panelStateRef.current = 'loading';
      setSelectedCandidate(candidate);
      setCurrentMatchPanelView(MatchPanelView.Details);
    },
    [
      allAgreementCandidates,
      analyticsContext,
      collectibleMatchesView,
      isCollectibleMatchesRequest,
      logEvent,
    ],
  );

  const selectedMatchIndex = useMemo(() => {
    const selectedId = selectedCandidate?.id;
    if (selectedId == null) {
      return -1;
    }
    return allAgreementCandidates.findIndex((match) => match.id === selectedId);
  }, [allAgreementCandidates, selectedCandidate?.id]);

  const handleNavigateCandidate = useCallback(
    (
      direction: 'previous' | 'next',
      candidate: AgreementCandidateResponse,
      fromRowPosition: number,
      toRowPosition: number,
    ) => {
      panelNavigationCountRef.current += 1;
      logEvent(LicenseManagerClickEvent.MatchDetailsPanelNavigationClickEvent, {
        candidateType: analyticsCandidateType,
        agreementCandidateId: candidate.id ?? '',
        direction,
        fromRowPosition,
        toRowPosition,
        navigationCount: panelNavigationCountRef.current,
      });
      if (candidate.id) {
        logEvent(LicenseManagerClickEvent.ViewAgreementCandidateClickEvent, {
          candidate: candidate.id,
          ...analyticsContext,
          ...(isCollectibleMatchesRequest ? { sourceView: collectibleMatchesView } : {}),
          rowPosition: toRowPosition,
        });
      }
      panelStateRef.current = 'loading';
      setSelectedCandidate(candidate);
      setCurrentMatchPanelView(MatchPanelView.Details);
    },
    [
      analyticsCandidateType,
      analyticsContext,
      collectibleMatchesView,
      isCollectibleMatchesRequest,
      logEvent,
    ],
  );

  const matchDetailsNavigation = useMemo((): MatchDetailsPanelNavigation | undefined => {
    if (selectedMatchIndex < 0) {
      return undefined;
    }

    return {
      onPrevious: () => {
        const previousMatch = allAgreementCandidates[selectedMatchIndex - 1];
        if (previousMatch) {
          handleNavigateCandidate(
            'previous',
            previousMatch,
            selectedMatchIndex + 1,
            selectedMatchIndex,
          );
        }
      },
      onNext: () => {
        const nextMatch = allAgreementCandidates[selectedMatchIndex + 1];
        if (nextMatch) {
          handleNavigateCandidate(
            'next',
            nextMatch,
            selectedMatchIndex + 1,
            selectedMatchIndex + 2,
          );
        }
      },
      canGoPrevious: selectedMatchIndex > 0,
      canGoNext: selectedMatchIndex < allAgreementCandidates.length - 1,
    };
  }, [allAgreementCandidates, handleNavigateCandidate, selectedMatchIndex]);

  const handleCloseMatchPanelProgrammatically = useCallback(() => {
    setCurrentMatchPanelView(MatchPanelView.None);
    panelOpenedAtRef.current = null;
    offerPanelOpenedAtRef.current = null;
  }, []);

  const handleDismissMatchPanel = useCallback(
    (dismissMethod: MatchesSidePanelDismissReason | 'closeButton') => {
      if (currentMatchPanelView === MatchPanelView.None) {
        return;
      }
      const openedAt = panelOpenedAtRef.current;
      logEvent(LicenseManagerClickEvent.MatchDetailsPanelDismissClickEvent, {
        candidateType: analyticsCandidateType,
        agreementCandidateId: selectedCandidate?.id ?? '',
        panelView: currentMatchPanelView,
        panelState: panelStateRef.current,
        dismissMethod,
        timeSincePanelOpenedMs: openedAt === null ? 0 : Math.max(0, Date.now() - openedAt),
        timeSinceOfferOpenedMs:
          offerPanelOpenedAtRef.current === null
            ? 0
            : Math.max(0, Date.now() - offerPanelOpenedAtRef.current),
        navigationCount: panelNavigationCountRef.current,
      });
      setCurrentMatchPanelView(MatchPanelView.None);
      panelOpenedAtRef.current = null;
      offerPanelOpenedAtRef.current = null;
    },
    [analyticsCandidateType, currentMatchPanelView, logEvent, selectedCandidate?.id],
  );

  const handleCloseButtonClick = useCallback(() => {
    handleDismissMatchPanel('closeButton');
  }, [handleDismissMatchPanel]);

  const handlePanelStateChange = useCallback((state: MatchPanelState) => {
    panelStateRef.current = state;
  }, []);

  const handleMatchIgnored = useCallback(() => {
    const ignoredId = selectedCandidate?.id;
    // Advance to the match after this one; fall back to the previous when it was the last row.
    const ignoredIndex = allAgreementCandidates.findIndex((match) => match.id === ignoredId);
    const nextCandidate =
      allAgreementCandidates[ignoredIndex + 1] ?? allAgreementCandidates[ignoredIndex - 1];
    if (ignoredId) {
      markMatchCandidateIgnored(queryClient, ignoredId);
      universeBulkSelection?.onRemove(ignoredId);
    }
    if (nextCandidate) {
      setSelectedCandidate(nextCandidate);
      setCurrentMatchPanelView(MatchPanelView.Details);
    } else {
      handleCloseMatchPanelProgrammatically();
    }
  }, [
    allAgreementCandidates,
    handleCloseMatchPanelProgrammatically,
    queryClient,
    selectedCandidate?.id,
    universeBulkSelection,
  ]);

  const openFilterDrawer = useCallback(() => {
    setCurrentMatchPanelView(MatchPanelView.None);
    panelOpenedAtRef.current = null;
    setFilterDrawerOpen(true);
  }, []);

  const closeFilterDrawer = useCallback(() => {
    setFilterDrawerOpen(false);
    filterButtonRef.current?.focus();
  }, []);

  const handleOfferLicense = useCallback(
    (row?: UniverseMatchesBulkSelectionRow) => {
      singleOfferRowRef.current = row;
      offerPanelOpenedAtRef.current = Date.now();
      panelStateRef.current = 'loading';
      logEvent(LicenseManagerClickEvent.MatchDetailsPanelOfferLicenseClickEvent, {
        candidateType: analyticsCandidateType,
        agreementCandidateId: selectedCandidate?.id ?? '',
        rowPosition: selectedMatchIndex + 1,
        ...(isCollectibleMatchesRequest
          ? { source: 'sidebar', sourceView: collectibleMatchesView }
          : {}),
      });
      setCurrentMatchPanelView(MatchPanelView.Offer);
    },
    [
      analyticsCandidateType,
      collectibleMatchesView,
      isCollectibleMatchesRequest,
      logEvent,
      selectedCandidate?.id,
      selectedMatchIndex,
    ],
  );
  const handleOpenCandidateOffer = useCallback(
    (row: UniverseMatchesBulkSelectionRow) => {
      singleOfferRowRef.current = row;
      offerPanelOpenedAtRef.current = Date.now();
      panelStateRef.current = 'loading';
      logEvent(LicenseManagerClickEvent.MatchDetailsPanelOfferLicenseClickEvent, {
        candidateType: analyticsCandidateType,
        agreementCandidateId: row.candidate.id ?? '',
        rowPosition: allAgreementCandidates.findIndex(({ id }) => id === row.candidate.id) + 1,
      });
      setSelectedCandidate(row.candidate);
      setCurrentMatchPanelView(MatchPanelView.Offer);
    },
    [allAgreementCandidates, analyticsCandidateType, logEvent],
  );

  const handleBackFromOffer = useCallback(() => {
    singleOfferRowRef.current = undefined;
    offerPanelOpenedAtRef.current = null;
    panelStateRef.current = 'ready';
    setCurrentMatchPanelView(MatchPanelView.Details);
  }, []);

  const handleAgreementSuccess = useCallback(
    (agreement: AgreementResponse) => {
      setCurrentMatchPanelView(MatchPanelView.None);
      panelOpenedAtRef.current = null;
      offerPanelOpenedAtRef.current = null;
      const agreementId = agreement.id?.trim();
      if (selectedCandidate && agreementId) {
        const singleOfferRow = singleOfferRowRef.current;
        singleOfferRowRef.current = undefined;
        if (selectedCandidate.id) {
          universeBulkSelection?.onRemove(selectedCandidate.id);
        }
        setSelectedCandidate({
          ...selectedCandidate,
          agreementId,
        });
        if (singleOfferRow && singleOfferRow.candidate.id === selectedCandidate.id) {
          onSingleOfferSuccess?.(singleOfferRow, agreement);
        }
      }
    },
    [
      onSingleOfferSuccess,
      setCurrentMatchPanelView,
      selectedCandidate,
      setSelectedCandidate,
      universeBulkSelection,
    ],
  );

  const matchPanelAriaLabel =
    currentMatchPanelView === MatchPanelView.Offer
      ? translate('Heading.NewLicenseOffer')
      : translate('Heading.ViewMatch');

  useEffect(() => {
    if (
      !candidatesQuery.isSuccess ||
      candidatesQuery.isFetching ||
      candidatesQuery.isPlaceholderData ||
      hasNoMatches ||
      (!isCollectibleMatchesRequest && hasNoIpFamilies)
    ) {
      return;
    }

    logOnce(
      LicenseManagerImpressionEvent.MatchesTableResultsImpressionEvent,
      {
        ...analyticsContext,
        loadedResultCount: allAgreementCandidates.length,
        hasNextPage: candidatesQuery.hasNextPage ?? false,
      },
      analyticsContextDedupeKey,
    );
  }, [
    allAgreementCandidates.length,
    analyticsContext,
    analyticsContextDedupeKey,
    candidatesQuery.hasNextPage,
    candidatesQuery.isFetching,
    candidatesQuery.isPlaceholderData,
    candidatesQuery.isSuccess,
    hasNoIpFamilies,
    hasNoMatches,
    isCollectibleMatchesRequest,
    logOnce,
  ]);

  useEffect(() => {
    if (
      !showCollectibleViewToggle ||
      candidatesQuery.isFetching ||
      candidatesQuery.isPlaceholderData ||
      lastImpressedCollectibleMatchesViewRef.current === collectibleMatchesView
    ) {
      return;
    }

    const isInitialView = lastImpressedCollectibleMatchesViewRef.current == null;
    logEvent(LicenseManagerImpressionEvent.MatchesBrowseViewImpressionEvent, {
      candidateType: AgreementCandidateType.Collectible,
      selectedView: collectibleMatchesView,
      loadedResultCount: allAgreementCandidates.length,
      hasNextPage: candidatesQuery.hasNextPage ?? false,
      isInitialView,
    });
    lastImpressedCollectibleMatchesViewRef.current = collectibleMatchesView;
  }, [
    allAgreementCandidates.length,
    candidatesQuery.hasNextPage,
    candidatesQuery.isFetching,
    candidatesQuery.isPlaceholderData,
    collectibleMatchesView,
    logEvent,
    showCollectibleViewToggle,
  ]);

  useEffect(() => {
    if (
      !candidatesQuery.isSuccess ||
      candidatesQuery.isFetching ||
      candidatesQuery.isPlaceholderData ||
      !hasNoMatches ||
      (isCollectibleMatchesRequest && !hasActiveFilters)
    ) {
      return;
    }

    const eventName = hasActiveFilters
      ? LicenseManagerImpressionEvent.EmptyStateMatchesTableNoMatchesWithAppliedFiltersImpressionEvent
      : LicenseManagerImpressionEvent.EmptyStateMatchesTableNoMatchesImpressionEvent;
    logOnce(
      eventName,
      {
        ...analyticsContext,
      },
      analyticsContextDedupeKey,
    );
  }, [
    analyticsContext,
    analyticsContextDedupeKey,
    candidatesQuery.isFetching,
    candidatesQuery.isPlaceholderData,
    candidatesQuery.isSuccess,
    hasActiveFilters,
    hasNoMatches,
    isCollectibleMatchesRequest,
    logOnce,
  ]);

  let content: React.ReactElement;
  if (candidatesQuery.isPending || (!isCollectibleMatchesRequest && ipFamiliesReq.isPending)) {
    content = (
      <div className={classes.loading}>
        <CircularProgress />
      </div>
    );
  } else if (
    candidatesQuery.error != null ||
    (!isCollectibleMatchesRequest && ipFamiliesReq.error != null)
  ) {
    const loadError = candidatesQuery.error ?? ipFamiliesReq.error;
    content = <IpLoadError error={loadError} />;
  } else if (hasNoMatches) {
    if (hasActiveFilters) {
      content =
        candidateType === AgreementCandidateType.Collectible ? (
          <NoMatchesWithFiltersContent
            candidateType={AgreementCandidateType.Collectible}
            onResetFilters={handleResetFilters}
          />
        ) : (
          <NoMatchesWithFiltersContent
            candidateType={AgreementCandidateType.Universe}
            onResetFilters={handleResetFilters}
            openDialog={openDialog}
            maxLimit={maxManualRequestsLimit ?? 0}
          />
        );
    } else {
      content =
        candidateType === AgreementCandidateType.Collectible ? (
          <NoMatchesContent candidateType={AgreementCandidateType.Collectible} />
        ) : (
          <NoMatchesContent
            candidateType={AgreementCandidateType.Universe}
            openDialog={openDialog}
            maxLimit={maxManualRequestsLimit ?? 0}
          />
        );
    }
  } else if (!isCollectibleMatchesRequest && hasNoIpFamilies) {
    logOnce(LicenseManagerImpressionEvent.EmptyStateMatchesTableCreateIpFamilyImpressionEvent);
    content = <NoIpFamiliesContent />;
  } else {
    content =
      candidateType === AgreementCandidateType.Collectible ? (
        collectibleMatchesView === 'grid' ? (
          <CollectibleMatchesGrid
            dataReq={candidatesQuery}
            onSelectMatch={handleSelectCandidate}
            selectedMatchId={isMatchPanelOpen ? (selectedCandidate?.id ?? undefined) : undefined}
            onLoadMore={handleLoadMore}
          />
        ) : (
          <CollectibleMatchesTable
            dataReq={candidatesQuery}
            onSelectMatch={handleSelectCandidate}
            selectedMatchId={isMatchPanelOpen ? (selectedCandidate?.id ?? undefined) : undefined}
            sortBy={sort.sortBy}
            sortDirection={sort.sortDirection}
            onSort={handleSort}
            onLoadMore={handleLoadMore}
          />
        )
      ) : (
        <UniverseMatchesTableComponent
          dataReq={candidatesQuery}
          onSelectMatch={handleSelectCandidate}
          agreementStatusesColumn={agreementStatusesColumn}
          selectedMatchId={isMatchPanelOpen ? (selectedCandidate?.id ?? undefined) : undefined}
          bulkSelection={universeBulkSelection}
          hiddenCandidateIds={hiddenCandidateIds}
          sortBy={sort.sortBy}
          sortDirection={sort.sortDirection}
          onSort={handleSort}
          onLoadMore={handleLoadMore}
          renderRowActions={
            renderUniverseRowActions
              ? (row, openDetails) =>
                  renderUniverseRowActions(row, openDetails, () => handleOpenCandidateOffer(row))
              : undefined
          }
        />
      );
  }

  const filterButton = (
    <Button
      ref={filterButtonRef}
      onClick={openFilterDrawer}
      endIcon={<FilterListIcon />}
      variant='outlined'
      color='inherit'
      aria-hidden={isSidePanelOpen ? true : undefined}
      tabIndex={isSidePanelOpen ? -1 : undefined}
      classes={{ root: classes.filterButtonRoot }}>
      {translate('Action.FilterBy')}
    </Button>
  );
  const collectibleSortValue: CollectibleMatchesSort | undefined =
    sort.sortBy === AgreementCandidateIndexSortBy.FavoriteCount ||
    sort.sortBy === AgreementCandidateIndexSortBy.Price ||
    sort.sortBy === AgreementCandidateIndexSortBy.DiscoveredAt
      ? { sortBy: sort.sortBy, sortDirection: sort.sortDirection }
      : undefined;

  return (
    <div
      className={
        tableSelectionBar != null
          ? 'flex flex-col gap-small [--unified-matches-selection-bar-height:0px]'
          : undefined
      }
      data-unified-matches-sticky-scope={tableSelectionBar != null ? true : undefined}>
      {candidateType !== AgreementCandidateType.Collectible && (
        <div
          className={cx(
            classes.filtersContainer,
            tableSelectionBar != null && classes.filtersContainerWithTableSelectionBar,
          )}>
          <IpFamilyFilterChip
            selectedIpFamilyId={filters.ipFamilyId}
            onFilterChange={handleIpFamilyFilterChange}
          />
          <MatchCandidateOfferStatusFilterChip
            selected={filters.offerStatusFilter}
            onFilterChange={handleOfferStatusFilterChange}
          />
          <DauRangeFilterChip
            selectedRange={filters.dauRange}
            onFilterChange={handleDauRangeChange}
          />
          <LifetimeVisitsRangeFilterChip
            selectedRange={filters.lifetimeVisitsRange}
            onFilterChange={handleLifetimeVisitsRangeChange}
          />
          <ContentMaturityFilterChip
            selectedRatings={filters.contentMaturities}
            onFilterChange={handleContentMaturityChange}
          />
        </div>
      )}
      {isCollectibleMatchesRequest && (
        <div
          className={cx(
            classes.filtersContainer,
            tableSelectionBar != null && classes.filtersContainerWithTableSelectionBar,
          )}>
          <IpFamilyFilterChip
            selectedIpFamilyId={filters.ipFamilyId}
            onFilterChange={handleIpFamilyFilterChange}
          />
          <CollectiblePriceFilterChip
            value={filters.collectiblePriceRange}
            onChange={handleCollectiblePriceRangeChange}
          />
          <CreatorEarningsBucketFilterChip
            value={filters.creatorEarningsBucket}
            onChange={handleCreatorEarningsBucketChange}
          />
          <CollectibleMatchesSortChip
            value={collectibleSortValue}
            onChange={handleCollectibleSortChange}
          />
          <div className={classes.filterButtonContainer}>
            {showCollectibleViewToggle && (
              <GridListViewToggle
                value={collectibleMatchesView}
                onChange={handleCollectibleMatchesViewChange}
                testId='collectible-matches-view-toggle'
              />
            )}
            {filterButton}
          </div>
        </div>
      )}
      <span className='[display:contents]'>{tableSelectionBar}</span>

      <MatchesSidePanel
        open={filterDrawerOpen && !areSidePanelsSuspended}
        onDismiss={closeFilterDrawer}
        testId='matches-filter-side-panel'
        ariaLabel={translate('Action.FilterBy')}
        dismissMode='filter'
        dismissTriggerRef={filterButtonRef}>
        <MatchesFilterPanel title={translate('Action.FilterBy')} onClose={closeFilterDrawer}>
          {!isCollectibleMatchesRequest && (
            <MatchesFilterPanelContent
              selectedIpFamilyId={filters.ipFamilyId}
              selectedDauRange={filters.dauRange}
              selectedLifetimeVisitsRange={filters.lifetimeVisitsRange}
              selectedContentMaturities={filters.contentMaturities}
              selectedOfferStatusFilter={filters.offerStatusFilter}
              onIpFamilyChange={handleIpFamilyFilterChange}
              onDauRangeChange={handleDauRangeChange}
              onLifetimeVisitsRangeChange={handleLifetimeVisitsRangeChange}
              onContentMaturityChange={handleContentMaturityChange}
              onOfferStatusFilterChange={handleOfferStatusFilterChange}
            />
          )}
          {isCollectibleMatchesRequest && (
            <CollectibleCategoryFilter
              value={filters.collectibleCategory}
              onChange={handleCollectibleCategoryChange}
            />
          )}
        </MatchesFilterPanel>
      </MatchesSidePanel>

      <MatchesSidePanel
        open={isMatchPanelOpen && !areSidePanelsSuspended}
        onDismiss={handleDismissMatchPanel}
        testId='matches-side-panel'
        ariaLabel={matchPanelAriaLabel}
        dismissMode='match'>
        {selectedCandidateFromMatches &&
          currentMatchPanelView === MatchPanelView.Details &&
          (isCollectibleMatchesRequest ? (
            <CollectibleMatchDetailsPanelContent
              candidate={selectedCandidateFromMatches}
              onClose={handleCloseButtonClick}
              onOfferLicense={() => handleOfferLicense()}
              onIgnored={handleMatchIgnored}
              agreementStatusFromList={matchPanelAgreementStatus}
              navigation={matchDetailsNavigation}
              rowPosition={selectedMatchIndex + 1}
              sourceView={collectibleMatchesView}
              onPanelStateChange={handlePanelStateChange}
            />
          ) : (
            <MatchDetailsPanelContent
              candidate={selectedCandidateFromMatches}
              onClose={handleCloseButtonClick}
              onOfferLicense={handleOfferLicense}
              offerLicenseDisabledReason={offerLicenseDisabledReason}
              offerLicenseDisabledReasonLink={offerLicenseDisabledReasonLink}
              allowIgnoreMatch={allowIgnoreMatch}
              agreementStatusFromList={matchPanelAgreementStatus}
              navigation={matchDetailsNavigation}
              onIgnored={handleMatchIgnored}
              rowPosition={selectedMatchIndex + 1}
              onPanelStateChange={handlePanelStateChange}
              getEnforcementAction={getUniverseMatchDetailsAction}
            />
          ))}
        {selectedCandidate &&
          currentMatchPanelView === MatchPanelView.Offer &&
          (isCollectibleMatchesRequest ? (
            <CollectibleMatchOfferPanelContent
              candidate={selectedCandidate}
              onSuccess={handleAgreementSuccess}
              onBack={handleBackFromOffer}
              onClose={handleCloseButtonClick}
              source='sidebar'
              sourceView={collectibleMatchesView}
              onPanelStateChange={handlePanelStateChange}
            />
          ) : (
            <MatchOfferPanelContent
              key={selectedCandidate.id}
              candidate={selectedCandidate}
              onSuccess={handleAgreementSuccess}
              onBack={handleBackFromOffer}
              onClose={handleCloseButtonClick}
              source='sidebar'
              onPanelStateChange={handlePanelStateChange}
            />
          ))}
      </MatchesSidePanel>

      {content}
    </div>
  );
};

export default Matches;
