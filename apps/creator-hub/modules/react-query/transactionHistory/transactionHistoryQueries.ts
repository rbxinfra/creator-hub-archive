import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import type {
  FiatTransactionDetail,
  FiatTransactionTotalsResponse,
  SearchFiatPayoutSourcesResponse,
  SearchFiatTransactionsResponse,
  SearchVirtualTransactionsResponse,
  VirtualTransactionDetail,
  VirtualTransactionTotalsResponse,
} from '@rbx/client-transaction-history-api/v1';
import {
  createTransactionExport,
  getFiatTransactionDetail,
  getFiatTransactionTotals,
  getVirtualTransactionDetail,
  getVirtualTransactionTotals,
  listVirtualTransactionsByFiat,
  searchFiatTransactions,
  searchVirtualTransactions,
} from '@modules/clients/transactionHistory';
import type {
  CreateTransactionExportParams,
  GetFiatTransactionTotalsParams,
  GetTransactionDetailParams,
  GetVirtualTransactionTotalsParams,
  ListVirtualTransactionsByFiatParams,
  SearchFiatTransactionsParams,
  SearchVirtualTransactionsParams,
} from '@modules/clients/transactionHistory';

const InitialCursor = '';
const TransactionHistoryKey = ['transaction-history'] as const;

export interface TransactionQueryActivation {
  /** Call sites must opt in; future tab gates can compose into this value. */
  enabled: boolean;
}

export const transactionHistoryKeys = {
  all: TransactionHistoryKey,
  virtualSearch: (params: SearchVirtualTransactionsParams) =>
    [...TransactionHistoryKey, 'virtual-search', params] as const,
  fiatSearch: (params: SearchFiatTransactionsParams) =>
    [...TransactionHistoryKey, 'fiat-search', params] as const,
  fiatPayoutSources: (params: ListVirtualTransactionsByFiatParams) =>
    [...TransactionHistoryKey, 'fiat-payout-sources', params] as const,
  virtualDetail: (params: GetTransactionDetailParams) =>
    [...TransactionHistoryKey, 'virtual-detail', params] as const,
  fiatDetail: (params: GetTransactionDetailParams) =>
    [...TransactionHistoryKey, 'fiat-detail', params] as const,
  virtualTotals: (params: GetVirtualTransactionTotalsParams) =>
    [...TransactionHistoryKey, 'virtual-totals', params] as const,
  fiatTotals: (params: GetFiatTransactionTotalsParams) =>
    [...TransactionHistoryKey, 'fiat-totals', params] as const,
};

const nextCursor = (pageInfo: { hasMore?: boolean; nextCursor?: string | null } | undefined) =>
  pageInfo?.hasMore === true && pageInfo.nextCursor ? pageInfo.nextCursor : undefined;

export const useCreateTransactionExport = () =>
  useMutation({
    mutationFn: (params: CreateTransactionExportParams) => createTransactionExport(params),
  });

export const useInfiniteSearchVirtualTransactions = (
  params: SearchVirtualTransactionsParams,
  activation: TransactionQueryActivation,
) =>
  useInfiniteQuery<SearchVirtualTransactionsResponse>({
    queryKey: transactionHistoryKeys.virtualSearch(params),
    queryFn: ({ pageParam, signal }) =>
      searchVirtualTransactions(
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
