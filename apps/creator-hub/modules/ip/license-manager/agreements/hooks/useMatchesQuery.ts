import { useMemo } from 'react';
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  type QueryClient,
  type UseInfiniteQueryResult,
  type InfiniteData,
} from '@tanstack/react-query';
import type {
  AgreementCandidateIndexOfferStatusFilter,
  AgreementCandidateIndexSortBy,
  AgreementCandidateIndexSortDirection,
  AgreementCandidateResponse,
  AvatarCategory,
  IndexedAgreementCandidateResponse,
  ListIndexedAgreementCandidatesResponse,
  UniverseContentMaturity,
} from '@rbx/client-content-licensing-api/v1';
import {
  AgreementCandidateIndexOfferStatusFilter as IndexedOfferStatusFilter,
  AgreementCandidateType,
  CreatorEarningsBucket,
  DauBucket,
  LifetimeVisitBucket,
} from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { MATCHES_QUERY_KEY } from '../../queryKeys';
import { DauRange } from '../components/DauRangeFilterChip';
import type { AgreementStatusesColumnProps } from '../components/IphMatchStatusLabel';
import { LifetimeVisitsRange } from '../components/LifetimeVisitsRangeFilterChip';
import { MatchCandidateOfferStatusFilter } from '../components/MatchCandidateOfferStatusFilterChip';
import { useAgreementStatusesByIdsQuery } from './useAgreementStatusesByIdsQuery';

export interface MatchesCandidatesRequestMetrics {
  activeFilterCount: number;
  candidateType: AgreementCandidateType;
  contentMaturityFilterCount: number;
  filterMode: 'filtered' | 'unfiltered';
  hasAvatarCategoryFilter: boolean;
  hasContentMaturityFilter: boolean;
  hasCreatorEarningsFilter: boolean;
  hasDauFilter: boolean;
  hasIpFamilyFilter: boolean;
  hasLifetimeVisitsFilter: boolean;
  hasNextPage: boolean;
  hasOfferStatusFilter: boolean;
  hasPriceFilter: boolean;
  hasSort: boolean;
  outcome: 'success' | 'failure';
  pageSize: number;
  requestDurationMs: number;
  requestPage: 'initial' | 'loadMore';
  responseResultCount: number;
}

type MatchesCandidatesRequestContext = Omit<
  MatchesCandidatesRequestMetrics,
  'hasNextPage' | 'outcome' | 'requestDurationMs' | 'responseResultCount'
>;

interface MatchesQueryOptions {
  pageSize: number;
  ipFamilyId?: string;
  dauRange?: DauRange;
  lifetimeVisitsRange?: LifetimeVisitsRange;
  contentMaturityRatings?: UniverseContentMaturity[];
  /** Client-side filter aligned with the matches table status column (use with loadAgreementStatuses). */
  offerStatusFilter?: MatchCandidateOfferStatusFilter;
  sortBy?: AgreementCandidateIndexSortBy;
  sortDirection?: AgreementCandidateIndexSortDirection;
  candidateType?: AgreementCandidateType;
  creatorEarningsBucket?: CreatorEarningsBucket;
  avatarCategories?: AvatarCategory[];
  priceMin?: number;
  priceMax?: number;
  enabled?: boolean;
  onRequestCompleted?: (metrics: MatchesCandidatesRequestMetrics) => void;
  /**
   * When true, batch-loads agreement statuses for loaded candidates and exposes agreementStatusesColumn
   * for the matches table and offer-status filtering.
   */
  loadAgreementStatuses?: boolean;
}

/** Translate from the UI DAU range to backend buckets. */
const convertDauRangeToDau7DayBuckets = (dauRange?: DauRange): DauBucket[] | undefined => {
  if (dauRange === undefined) {
    return undefined;
  }
  switch (dauRange) {
    case DauRange.High:
      return [DauBucket.Large];
    case DauRange.Low:
      return [DauBucket.Small, DauBucket.Large];
    case DauRange.All:
      return undefined;
    default:
      return undefined;
  }
};

/** Translate from our FE LifetimeVisitsRange construct to the backend buckets */
const convertLifetimeVisitsRangeToLifetimeVisitBucket = (
  lifetimeVisitsRange?: LifetimeVisitsRange,
): LifetimeVisitBucket[] | undefined => {
  if (lifetimeVisitsRange === undefined) {
    return undefined;
  }
  switch (lifetimeVisitsRange) {
    case LifetimeVisitsRange.High:
      return [LifetimeVisitBucket.Large];
    case LifetimeVisitsRange.Low:
      return [LifetimeVisitBucket.Medium, LifetimeVisitBucket.Large];
    case LifetimeVisitsRange.All:
      return undefined;
    default:
      return undefined;
  }
};

/** Expand a minimum earnings selection into the exact buckets accepted by the backend. */
export const convertMinimumCreatorEarningsBucketToBuckets = (
  creatorEarningsBucket?: CreatorEarningsBucket,
): CreatorEarningsBucket[] | undefined => {
  if (creatorEarningsBucket === undefined) {
    return undefined;
  }
  switch (creatorEarningsBucket) {
    case CreatorEarningsBucket.Small:
      return [
        CreatorEarningsBucket.Small,
        CreatorEarningsBucket.Medium,
        CreatorEarningsBucket.Large,
        CreatorEarningsBucket.VeryLarge,
      ];
    case CreatorEarningsBucket.Medium:
      return [
        CreatorEarningsBucket.Medium,
        CreatorEarningsBucket.Large,
        CreatorEarningsBucket.VeryLarge,
      ];
    case CreatorEarningsBucket.Large:
      return [CreatorEarningsBucket.Large, CreatorEarningsBucket.VeryLarge];
    case CreatorEarningsBucket.Invalid:
    case CreatorEarningsBucket.VeryLarge:
    case CreatorEarningsBucket.NotApplicable:
    case CreatorEarningsBucket.BelowMinimum:
    default:
      return undefined;
  }
};

const convertOfferStatusFilter = (
  offerStatusFilter?: MatchCandidateOfferStatusFilter,
): AgreementCandidateIndexOfferStatusFilter | undefined => {
  if (offerStatusFilter === undefined) {
    return undefined;
  }
  switch (offerStatusFilter) {
    case MatchCandidateOfferStatusFilter.NoOfferSent:
      return IndexedOfferStatusFilter.NoOfferSent;
    case MatchCandidateOfferStatusFilter.HasAgreement:
      return IndexedOfferStatusFilter.HasAgreement;
    case MatchCandidateOfferStatusFilter.All:
      return undefined;
    default:
      return undefined;
  }
};

export type MatchesAgreementCandidate = AgreementCandidateResponse &
  Pick<
    IndexedAgreementCandidateResponse,
    'candidateContentCreatorType' | 'creatorEarningsBucket' | 'ipFamilyName' | 'priceRobux'
  >;

const normalizeIndexedAgreementCandidate = ({
  contentMaturity,
  ...candidate
}: IndexedAgreementCandidateResponse): MatchesAgreementCandidate => {
  const normalizedPrice =
    candidate.candidateType === AgreementCandidateType.Collectible
      ? { priceRobux: candidate.priceRobux ?? null }
      : {};

  return {
    ...candidate,
    ...normalizedPrice,
    universeContentMaturity: contentMaturity,
  };
};

type MatchesQueryPage = Omit<ListIndexedAgreementCandidatesResponse, 'agreementCandidates'> & {
  agreementCandidates?: MatchesAgreementCandidate[] | null;
};

type MatchesQueryResult = UseInfiniteQueryResult<
  InfiniteData<MatchesQueryPage, string | undefined>
> & {
  allAgreementCandidates: MatchesAgreementCandidate[];
  agreementStatusesColumn: AgreementStatusesColumnProps | undefined;
};

// Cached ignored ids (survive navigation); filtered out below so a just-ignored row stays hidden even when the lagging index refetches it back.
export const IGNORED_MATCH_CANDIDATE_IDS_QUERY_KEY = [...MATCHES_QUERY_KEY, 'ignoredCandidateIds'];

export const markMatchCandidateIgnored = (queryClient: QueryClient, candidateId: string): void => {
  queryClient.setQueryData<string[]>(IGNORED_MATCH_CANDIDATE_IDS_QUERY_KEY, (old) => {
    const existing = old ?? [];
    return existing.includes(candidateId) ? existing : [...existing, candidateId];
  });
};

const useIgnoredMatchCandidateIds = (): string[] =>
  useQuery<string[]>({
    queryKey: IGNORED_MATCH_CANDIDATE_IDS_QUERY_KEY,
    queryFn: () => [],
    initialData: [],
    staleTime: Infinity,
    gcTime: Infinity,
  }).data;

/**
 * Fetches the list of deepscan candidates (aka Agreement Candidates) for a specific account.
 *
 * This is distinct from manual scan candidates.
 * For that, see useManualMatchesQuery defined in apps/creator-hub/modules/ip/license-manager/agreements/hooks/useManualMatchesQuery.ts
 */
export const useMatchesQuery = (options: MatchesQueryOptions): MatchesQueryResult => {
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;

  const {
    pageSize,
    ipFamilyId,
    dauRange,
    lifetimeVisitsRange,
    contentMaturityRatings,
    offerStatusFilter,
    sortBy,
    sortDirection,
    candidateType,
    creatorEarningsBucket,
    avatarCategories,
    priceMin,
    priceMax,
    loadAgreementStatuses = false,
    enabled = true,
    onRequestCompleted,
  } = options;

  const request = useInfiniteQuery({
    queryKey: [
      ...MATCHES_QUERY_KEY,
      accountId,
      pageSize,
      ipFamilyId,
      dauRange,
      lifetimeVisitsRange,
      contentMaturityRatings,
      offerStatusFilter,
      sortBy,
      sortDirection,
      candidateType,
      candidateType === AgreementCandidateType.Collectible ? creatorEarningsBucket : undefined,
      candidateType === AgreementCandidateType.Collectible ? avatarCategories : undefined,
      candidateType === AgreementCandidateType.Collectible ? priceMin : undefined,
      candidateType === AgreementCandidateType.Collectible ? priceMax : undefined,
    ],
    queryFn: async ({ pageParam }: { pageParam: string | undefined }) => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }

      const dau7DayBuckets = convertDauRangeToDau7DayBuckets(dauRange);
      const hasIpFamilyFilter = Boolean(ipFamilyId);
      const hasDauFilter = dauRange != null && dauRange !== DauRange.All;
      const hasLifetimeVisitsFilter =
        lifetimeVisitsRange != null && lifetimeVisitsRange !== LifetimeVisitsRange.All;
      const hasContentMaturityFilter = Boolean(contentMaturityRatings?.length);
      const hasOfferStatusFilter =
        offerStatusFilter != null && offerStatusFilter !== MatchCandidateOfferStatusFilter.All;
      const hasCreatorEarningsFilter =
        candidateType === AgreementCandidateType.Collectible && creatorEarningsBucket !== undefined;
      const hasAvatarCategoryFilter =
        candidateType === AgreementCandidateType.Collectible && Boolean(avatarCategories?.length);
      const hasPriceFilter =
        candidateType === AgreementCandidateType.Collectible &&
        (priceMin !== undefined || priceMax !== undefined);
      const activeFilterCount = [
        hasIpFamilyFilter,
        hasDauFilter,
        hasLifetimeVisitsFilter,
        hasContentMaturityFilter,
        hasOfferStatusFilter,
        hasAvatarCategoryFilter,
        hasCreatorEarningsFilter,
        hasPriceFilter,
      ].filter(Boolean).length;
      const requestContext: MatchesCandidatesRequestContext = {
        activeFilterCount,
        candidateType: candidateType ?? AgreementCandidateType.Universe,
        contentMaturityFilterCount: contentMaturityRatings?.length ?? 0,
        filterMode: activeFilterCount > 0 ? ('filtered' as const) : ('unfiltered' as const),
        hasAvatarCategoryFilter,
        hasContentMaturityFilter,
        hasCreatorEarningsFilter,
        hasDauFilter,
        hasIpFamilyFilter,
        hasLifetimeVisitsFilter,
        hasOfferStatusFilter,
        hasPriceFilter,
        hasSort: sortBy != null,
        pageSize,
        requestPage: pageParam == null ? ('initial' as const) : ('loadMore' as const),
      };
      const executeRequest = async <
        T extends {
          agreementCandidates?: readonly unknown[] | null;
          nextPageToken?: string | null;
        },
      >(
        performRequest: () => Promise<T>,
      ): Promise<T> => {
        const startedAt = Date.now();
        try {
          const response = await performRequest();
          onRequestCompleted?.({
            ...requestContext,
            hasNextPage: Boolean(response.nextPageToken),
            outcome: 'success',
            requestDurationMs: Math.max(0, Date.now() - startedAt),
            responseResultCount: response.agreementCandidates?.length ?? 0,
          });
          return response;
        } catch (error) {
          onRequestCompleted?.({
            ...requestContext,
            hasNextPage: false,
            outcome: 'failure',
            requestDurationMs: Math.max(0, Date.now() - startedAt),
            responseResultCount: 0,
          });
          throw error;
        }
      };

      const response = await executeRequest(() =>
        contentLicensingClient.listIndexedAgreementCandidatesByAccount(
          accountId,
          pageSize,
          pageParam,
          false,
          ipFamilyId,
          dau7DayBuckets,
          convertLifetimeVisitsRangeToLifetimeVisitBucket(lifetimeVisitsRange),
          contentMaturityRatings?.length ? contentMaturityRatings : undefined,
          convertOfferStatusFilter(offerStatusFilter),
          sortBy,
          sortDirection,
          candidateType,
          candidateType === AgreementCandidateType.Collectible
            ? convertMinimumCreatorEarningsBucketToBuckets(creatorEarningsBucket)
            : undefined,
          candidateType === AgreementCandidateType.Collectible ? avatarCategories : undefined,
          candidateType === AgreementCandidateType.Collectible ? priceMin : undefined,
          candidateType === AgreementCandidateType.Collectible ? priceMax : undefined,
        ),
      );

      return {
        nextPageToken: response.nextPageToken,
        agreementCandidates:
          response.agreementCandidates?.map(normalizeIndexedAgreementCandidate) ?? [],
      };
    },
    initialPageParam: undefined,
    // oxlint-disable-next-line typescript/prefer-nullish-coalescing -- API may return `""` when there is no next page; `??` would keep fetching
    getNextPageParam: (lastPage) => lastPage.nextPageToken || undefined,
    enabled: enabled && !!accountId,
    // in order to avoid jank when filtering we'll keep the previous data
    // in the table until the new data is loaded
    placeholderData: keepPreviousData,
  });

  const ignoredCandidateIds = useIgnoredMatchCandidateIds();
  const ignoredCandidateIdSet = useMemo(() => new Set(ignoredCandidateIds), [ignoredCandidateIds]);

  const rawAgreementCandidates: AgreementCandidateResponse[] = useMemo(() => {
    const pages = request.data?.pages ?? [];
    const flattened = pages.flatMap((page) => page.agreementCandidates ?? []);
    if (ignoredCandidateIdSet.size === 0) {
      return flattened;
    }
    return flattened.filter(
      (candidate) => !candidate.id || !ignoredCandidateIdSet.has(candidate.id),
    );
  }, [request.data, ignoredCandidateIdSet]);

  const agreementIdsForStatuses = useMemo(
    () =>
      rawAgreementCandidates.map((c) => c.agreementId).filter((id): id is string => !!id?.trim()),
    [rawAgreementCandidates],
  );

  const agreementStatusesQuery = useAgreementStatusesByIdsQuery({
    agreementIds: agreementIdsForStatuses,
    enabled:
      loadAgreementStatuses && agreementIdsForStatuses.length > 0 && !!request.data?.pages?.length,
  });

  const agreementStatusesColumn: AgreementStatusesColumnProps | undefined = useMemo(
    () =>
      loadAgreementStatuses
        ? {
            statusByAgreementId: agreementStatusesQuery.data?.statusesByAgreementId,
            errorsByAgreementId: agreementStatusesQuery.data?.errorsByAgreementId,
            isPending: agreementStatusesQuery.isPending,
            isError: agreementStatusesQuery.isError,
          }
        : undefined,
    [
      loadAgreementStatuses,
      agreementStatusesQuery.data,
      agreementStatusesQuery.isPending,
      agreementStatusesQuery.isError,
    ],
  );

  /* oxlint-disable typescript/no-unsafe-type-assertion -- useInfiniteQuery pageParam inferred as unknown vs string | undefined */
  return {
    // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- composed return; spreading query is intentional here
    ...request,
    allAgreementCandidates: rawAgreementCandidates,
    agreementStatusesColumn,
  } as MatchesQueryResult;
  /* oxlint-enable typescript/no-unsafe-type-assertion */
};

export type UseMatchesQueryResult = ReturnType<typeof useMatchesQuery>;

export default useMatchesQuery;
