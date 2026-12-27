import {
  type UseQueryResult,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
} from '@tanstack/react-query';
import type {
  FiatTransactionDetail,
  FiatTransactionTotalsResponse,
  ListRecentFiatTransactionsResponse,
  SearchFiatPayoutSourcesResponse,
  SearchFiatTransactionsResponse,
  SearchVirtualTransactionsResponse,
  VirtualTransactionDetail,
  VirtualTransactionTotalsResponse,
  WalletPayoutEarningsSummary,
} from '@rbx/client-transaction-history-api/v1';
import {
  createTransactionExport,
  getFiatTransactionDetail,
  getFiatTransactionTotals,
  getVirtualTransactionDetail,
  getVirtualTransactionTotals,
  getWalletPayoutEarningsSummary,
  listRecentFiatTransactions,
  listVirtualTransactionsByFiat,
  searchFiatTransactions,
  searchVirtualTransactions,
} from '@modules/clients/transactionHistory';
import type {
  CreateTransactionExportParams,
  GetFiatTransactionTotalsParams,
  GetTransactionDetailParams,
  GetVirtualTransactionTotalsParams,
  ListRecentFiatTransactionsParams,
  ListVirtualTransactionsByFiatParams,
  SearchFiatTransactionsParams,
  SearchVirtualTransactionsParams,
} from '@modules/clients/transactionHistory';

const InitialCursor = '';
const TransactionHistoryKey = ['transaction-history'] as const;
const InvalidVirtualPageMessage = 'Invalid virtual transaction snapshot page';

export interface TransactionQueryActivation {
  /** Call sites must opt in; future tab gates can compose into this value. */
  enabled: boolean;
  /** Separates cursor snapshots that intentionally restart with identical filters. */
  sessionKey?: string;
}

export const transactionHistoryKeys = {
  all: TransactionHistoryKey,
  virtualSearch: (params: SearchVirtualTransactionsParams) =>
    [...TransactionHistoryKey, 'virtual-search', params] as const,
  fiatSearch: (params: SearchFiatTransactionsParams) =>
    [...TransactionHistoryKey, 'fiat-search', params] as const,
  fiatRecent: (params: ListRecentFiatTransactionsParams) =>
    [...TransactionHistoryKey, 'fiat-recent', params] as const,
  fiatPayoutSources: (params: ListVirtualTransactionsByFiatParams) =>
    [...TransactionHistoryKey, 'fiat-payout-sources', params] as const,
  virtualDetail: (params: GetTransactionDetailParams) =>
    [...TransactionHistoryKey, 'virtual-detail', params] as const,
  fiatDetail: (params: GetTransactionDetailParams) =>
    [...TransactionHistoryKey, 'fiat-detail', params] as const,
  walletPayoutEarningsSummary: (params: GetTransactionDetailParams) =>
    [...TransactionHistoryKey, 'wallet-payout-earnings-summary', params] as const,
  virtualTotals: (params: GetVirtualTransactionTotalsParams) =>
    [...TransactionHistoryKey, 'virtual-totals', params] as const,
  fiatTotals: (params: GetFiatTransactionTotalsParams) =>
    [...TransactionHistoryKey, 'fiat-totals', params] as const,
};

const nextCursor = (pageInfo: { hasMore?: boolean; nextCursor?: string | null } | undefined) =>
  pageInfo?.hasMore === true && pageInfo.nextCursor ? pageInfo.nextCursor : undefined;

const isValidSnapshotTime = (value: unknown): value is Date =>
  value instanceof Date && !Number.isNaN(value.getTime());

const validateVirtualPage = (
  response: SearchVirtualTransactionsResponse,
  request: SearchVirtualTransactionsParams['request'],
): SearchVirtualTransactionsResponse => {
  const { asOfTime, pageInfo } = response;
  const requestedAsOfTime = request.asOfTime;
  const isContinuation = Boolean(request.page?.cursor);

  if (
    !isValidSnapshotTime(asOfTime) ||
    (requestedAsOfTime !== undefined &&
      (!isValidSnapshotTime(requestedAsOfTime) ||
        requestedAsOfTime.getTime() !== asOfTime.getTime())) ||
    pageInfo === undefined ||
    (pageInfo.hasMore === true && !pageInfo.nextCursor) ||
    (isContinuation && request.page?.previous !== true && !pageInfo.previousCursor) ||
    (pageInfo.nextCursor !== null &&
      pageInfo.nextCursor !== undefined &&
      pageInfo.nextCursor === pageInfo.previousCursor)
  ) {
    throw new TypeError(InvalidVirtualPageMessage);
  }

  return response;
};

export const useCreateTransactionExport = () =>
  useMutation({
    mutationFn: (params: CreateTransactionExportParams) => createTransactionExport(params),
  });

export const useSearchVirtualTransactions = (
  params: SearchVirtualTransactionsParams,
  activation: TransactionQueryActivation,
) =>
  useQuery<SearchVirtualTransactionsResponse>({
    queryKey: [...transactionHistoryKeys.virtualSearch(params), activation.sessionKey],
    queryFn: async ({ signal }) =>
      validateVirtualPage(await searchVirtualTransactions(params, signal), params.request),
    enabled: activation.enabled,
  });

export const useInfiniteSearchFiatTransactions = (
  params: SearchFiatTransactionsParams,
  activation: TransactionQueryActivation,
) =>
  useInfiniteQuery<SearchFiatTransactionsResponse>({
    queryKey: transactionHistoryKeys.fiatSearch(params),
    queryFn: ({ pageParam, signal }) =>
      searchFiatTransactions(
        {
          ...params,
          request: {
            ...params.request,
            page: {
              ...params.request.page,
              cursor: typeof pageParam === 'string' && pageParam ? pageParam : undefined,
            },
          },
        },
        signal,
      ),
    initialPageParam: InitialCursor,
    getNextPageParam: (lastPage) => nextCursor(lastPage.pageInfo),
    enabled: activation.enabled,
  });

/** First page of Banking-backed recent Fiat movements; the endpoint pages forward only. */
export const useRecentFiatTransactions = (
  params: ListRecentFiatTransactionsParams,
  activation: TransactionQueryActivation,
) =>
  useQuery<ListRecentFiatTransactionsResponse>({
    queryKey: transactionHistoryKeys.fiatRecent(params),
    queryFn: ({ signal }) => listRecentFiatTransactions(params, signal),
    enabled: activation.enabled,
  });

export const useInfiniteListVirtualTransactionsByFiat = (
  params: ListVirtualTransactionsByFiatParams,
  activation: TransactionQueryActivation,
) =>
  useInfiniteQuery<SearchFiatPayoutSourcesResponse>({
    queryKey: transactionHistoryKeys.fiatPayoutSources(params),
    queryFn: ({ pageParam, signal }) =>
      listVirtualTransactionsByFiat(
        {
          ...params,
          request: {
            ...params.request,
            page: {
              ...params.request.page,
              cursor: typeof pageParam === 'string' && pageParam ? pageParam : undefined,
            },
          },
        },
        signal,
      ),
    initialPageParam: InitialCursor,
    getNextPageParam: (lastPage) => nextCursor(lastPage.pageInfo),
    enabled: activation.enabled,
  });

export const useVirtualTransactionDetail = (
  params: GetTransactionDetailParams,
  activation: TransactionQueryActivation,
) =>
  useQuery<VirtualTransactionDetail>({
    queryKey: transactionHistoryKeys.virtualDetail(params),
    queryFn: ({ signal }) => getVirtualTransactionDetail(params, signal),
    enabled: activation.enabled,
  });

export const useFiatTransactionDetail = (
  params: GetTransactionDetailParams,
  activation: TransactionQueryActivation,
) =>
  useQuery<FiatTransactionDetail>({
    queryKey: transactionHistoryKeys.fiatDetail(params),
    queryFn: ({ signal }) => getFiatTransactionDetail(params, signal),
    enabled: activation.enabled,
  });

/** Expensive and expected to fail for large creators, so it never retries and is fetched at most once per payout. */
export const useWalletPayoutEarningsSummary = (
  params: GetTransactionDetailParams,
  activation: TransactionQueryActivation,
) =>
  useQuery<WalletPayoutEarningsSummary>({
    queryKey: transactionHistoryKeys.walletPayoutEarningsSummary(params),
    queryFn: ({ signal }) => getWalletPayoutEarningsSummary(params, signal),
    enabled: activation.enabled,
    retry: false,
    staleTime: Infinity,
  });

/**
 * Details for several Fiat rows at once, such as a withdrawal's linked fee row. `combine` must be a
 * stable reference; its result is only recomputed when a query result changes.
 */
export const useFiatTransactionDetails = <TCombined>(
  params: readonly GetTransactionDetailParams[],
  activation: TransactionQueryActivation,
  combine: (results: UseQueryResult<FiatTransactionDetail>[]) => TCombined,
) =>
  useQueries({
    queries: params.map((detailParams) => ({
      queryKey: transactionHistoryKeys.fiatDetail(detailParams),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getFiatTransactionDetail(detailParams, signal),
      enabled: activation.enabled,
    })),
    combine,
  });

export const useFiatTransactionTotals = (
  params: GetFiatTransactionTotalsParams,
  activation: TransactionQueryActivation,
) =>
  useQuery<FiatTransactionTotalsResponse>({
    queryKey: transactionHistoryKeys.fiatTotals(params),
    queryFn: ({ signal }) => getFiatTransactionTotals(params, signal),
    enabled: activation.enabled,
  });

export const useVirtualTransactionTotals = (
  params: GetVirtualTransactionTotalsParams,
  activation: TransactionQueryActivation,
) =>
  useQuery<VirtualTransactionTotalsResponse>({
    queryKey: transactionHistoryKeys.virtualTotals(params),
    queryFn: ({ signal }) => getVirtualTransactionTotals(params, signal),
    enabled: activation.enabled,
  });
