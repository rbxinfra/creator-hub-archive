import { type FC, useCallback, useMemo, useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import {
  ExportFormat,
  type FiatTransactionDetail,
  HolderType,
  TransactionSurface,
} from '@rbx/client-transaction-history-api/v1';
import { Alert, Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import { TransactionExportSchemaVersion } from '@modules/clients/transactionHistory';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import {
  useFiatTransactionDetail,
  useFiatTransactionDetails,
  useFiatTransactionTotals,
  useCreateTransactionExport,
  useInfiniteListVirtualTransactionsByFiat,
  useInfiniteSearchFiatTransactions,
  useWalletPayoutEarningsSummary,
} from '@modules/react-query/transactionHistory/transactionHistoryQueries';
import {
  EMPTY_WALLET_FILTER_STATE,
  type FiatTransaction,
  type TransactionDateRange,
  type TransactionSource,
  type TransactionSourceFilter,
  type TransactionSortOrder,
  type WalletFilterState,
} from '../../types';
import {
  fiatFiltersMatchNothing,
  hasActiveTransactionFilters,
  sameSourceFilters,
} from '../../utils/transactionFilters';
import {
  mapFiatTransactionDetail,
  mapFiatTransactions,
  mapVirtualTransactions,
  mapWalletPayoutEarnings,
} from '../../utils/transactionHistoryMapper';
import { buildFiatTransactionQuery } from '../../utils/transactionHistoryQuery';
import { WalletAmountRanges, useWalletFilterConfig } from '../../utils/walletFilterConfig';
import AppliedFiltersChips, { type AppliedFilterChipItem } from '../shared/AppliedFiltersChips';
import type { DownloadRange } from '../shared/DownloadCsvDialog';
import TransactionFiltersDrawer from '../shared/TransactionFiltersDrawer';
import TransactionsEmptyState, { TransactionsErrorState } from '../shared/TransactionsEmptyState';
import WalletFiltersBar, { getDefaultWalletDateRange } from './WalletFiltersBar';
import WalletSummaryCards from './WalletSummaryCards';
import WalletTransactionDetailsSheet from './WalletTransactionDetailsSheet';
import WalletTransactionsTable from './WalletTransactionsTable';

const DefaultPageSize = 10;
// One more than the sheet shows, since the open transaction is usually among the results.
const RecentTransactionsLimit = 4;
const FilterListMaxLength = 14;
const AllTimeDateRange: TransactionDateRange = { start: null, end: null };
const SourceFilters: Record<TransactionSource['kind'], TransactionSourceFilter> = {
  user: 'users',
  group: 'groups',
  experience: 'groups',
  platform: 'roblox',
  beneficiary: 'all',
  unknown: 'all',
};
const settleQuery = (request: Promise<unknown>): undefined => {
  request.catch(() => undefined);
  return undefined;
};
const combineLinkedDetails = (results: UseQueryResult<FiatTransactionDetail>[]) => ({
  transactions: results.flatMap((result) => {
    const mapped = mapFiatTransactionDetail(result.data);
    return mapped ? [mapped] : [];
  }),
  isLoading: results.some((result) => result.isLoading),
  isError: results.some((result) => result.isError),
  refetchFailed: () =>
    results.filter((result) => result.isError).forEach((result) => settleQuery(result.refetch())),
});
const truncateFilterValues = (values: readonly string[]): string => {
  const joined = values.join(', ');
  return joined.length <= FilterListMaxLength ? joined : `${joined.slice(0, FilterListMaxLength)}…`;
};

export interface WalletTransactionsTabProps {
  active: boolean;
  initialTransactionIds?: string[];
  onRelatedRobuxClick?: (walletTransactionId: string, transactionIds: string[]) => void;
}

interface WalletTransactionsWorkspaceProps {
  active: boolean;
  holderType: HolderType;
  holderId: string;
  initialTransactionIds?: string[];
  onRelatedRobuxClick?: (walletTransactionId: string, transactionIds: string[]) => void;
}

const WalletTransactionsWorkspace: FC<WalletTransactionsWorkspaceProps> = ({
  active,
  holderType,
  holderId,
  initialTransactionIds,
  onRelatedRobuxClick,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const filterConfig = useWalletFilterConfig();
  const [sortOrder, setSortOrder] = useState<TransactionSortOrder>('date_desc');
  const [dateRange, setDateRange] = useState<TransactionDateRange>(() =>
    initialTransactionIds?.length ? AllTimeDateRange : getDefaultWalletDateRange(),
  );
  const [filters, setFilters] = useState<WalletFilterState>(() => ({
    ...EMPTY_WALLET_FILTER_STATE,
    transactionIds: initialTransactionIds ?? [],
  }));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<FiatTransaction | null>(null);
  const [earningsSummaryOpenId, setEarningsSummaryOpenId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DefaultPageSize);
  const enabled = active && holderId.length > 0;
  const matchesNothing = fiatFiltersMatchNothing(filters);
  const queryEnabled = enabled && !matchesNothing;
  const query = useMemo(
    () => buildFiatTransactionQuery(filters, dateRange, sortOrder, WalletAmountRanges),
    [dateRange, filters, sortOrder],
  );
  const searchParams = useMemo(
    () => ({
      holderType,
      holderId,
      request: { query, page: { limit: pageSize } },
    }),
    [holderId, holderType, pageSize, query],
  );
  const search = useInfiniteSearchFiatTransactions(searchParams, { enabled: queryEnabled });
  const totalsParams = useMemo(
    () => ({ holderType, holderId, request: { query } }),
    [holderId, holderType, query],
  );
  const totals = useFiatTransactionTotals(totalsParams, { enabled: queryEnabled });
  const exportMutation = useCreateTransactionExport();
  const detailParams = useMemo(
    () => ({
      holderType,
      holderId,
      transactionId: selectedTransaction?.id ?? '',
    }),
    [holderId, holderType, selectedTransaction?.id],
  );
  const detail = useFiatTransactionDetail(detailParams, {
    enabled: enabled && selectedTransaction !== null,
  });
  const earningsSummaryOpen =
    selectedTransaction !== null && earningsSummaryOpenId === selectedTransaction.id;
  const earningsSummary = useWalletPayoutEarningsSummary(detailParams, {
    enabled: enabled && earningsSummaryOpen,
  });
  const mappedEarningsSummary = useMemo(
    () => mapWalletPayoutEarnings(earningsSummary.data),
    [earningsSummary.data],
  );
  const payoutParams = useMemo(
    () => ({
      holderType,
      holderId,
      transactionId: selectedTransaction?.id ?? '',
      request: { page: { limit: DefaultPageSize } },
    }),
    [holderId, holderType, selectedTransaction?.id],
  );
  const payoutSources = useInfiniteListVirtualTransactionsByFiat(payoutParams, {
    enabled:
      enabled &&
      selectedTransaction !== null &&
      (selectedTransaction.relatedVirtualTransactionCount ?? 0) > 0,
  });
  const transactions = useMemo(
    () => (matchesNothing ? [] : mapFiatTransactions(search.data?.pages[page - 1]?.transactions)),
    [matchesNothing, page, search.data?.pages],
  );
  const selectedDetail = useMemo(
    () => mapFiatTransactionDetail(detail.data) ?? selectedTransaction,
    [detail.data, selectedTransaction],
  );
  const linkedParams = useMemo(
    () =>
      (selectedDetail?.linkedTransactionIds ?? []).map((transactionId) => ({
        holderType,
        holderId,
        transactionId,
      })),
    [holderId, holderType, selectedDetail?.linkedTransactionIds],
  );
  const linked = useFiatTransactionDetails(linkedParams, { enabled }, combineLinkedDetails);
  // Wallet recents share the open row's movement type, and its counterparty when that is searchable.
  const recentFilters = useMemo((): WalletFilterState | null => {
    if (selectedTransaction === null) {
      return null;
    }
    return {
      ...(sameSourceFilters(selectedTransaction.source) ?? EMPTY_WALLET_FILTER_STATE),
      fiatMovementTypes: [selectedTransaction.movementType],
    };
  }, [selectedTransaction]);
  const recentParams = useMemo(
    () => ({
      holderType,
      holderId,
      request: {
        query: buildFiatTransactionQuery(
          recentFilters ?? EMPTY_WALLET_FILTER_STATE,
          AllTimeDateRange,
          'date_desc',
          WalletAmountRanges,
        ),
        page: { limit: RecentTransactionsLimit },
      },
    }),
    [holderId, holderType, recentFilters],
  );
  const recentSearch = useInfiniteSearchFiatTransactions(recentParams, {
    enabled: enabled && recentFilters !== null,
  });
  const recentTransactions = useMemo(
    () => mapFiatTransactions(recentSearch.data?.pages[0]?.transactions),
    [recentSearch.data?.pages],
  );
  const mappedPayoutSources = useMemo(
    () =>
      mapVirtualTransactions(
        payoutSources.data?.pages.flatMap(
          (response) =>
            response.items?.flatMap((item) => (item.transaction ? [item.transaction] : [])) ?? [],
        ),
      ),
    [payoutSources.data?.pages],
  );
  const hasNextPage =
    !matchesNothing && (page < (search.data?.pages.length ?? 0) || search.hasNextPage);
  const retryLabel = tPendingTranslation(
    'Try again',
    'Retry a wallet transaction request',
    translationKey('Action.RetryTransactionSearch', TranslationNamespace.Wallet),
  );
  const download = useCallback(
    (range: DownloadRange, idempotencyKey: string) => {
      const exportQuery =
        range === 'all'
          ? buildFiatTransactionQuery(filters, AllTimeDateRange, sortOrder, WalletAmountRanges)
          : query;
      return exportMutation.mutateAsync({
        holderType,
        holderId,
        idempotencyKey,
        request: {
          surface: TransactionSurface.Fiat,
          query: {
            fiatFilter: exportQuery.filter,
            movementTypes: exportQuery.movementTypes,
            earningsSources: exportQuery.earningsSources,
          },
          format: ExportFormat.Csv,
          schemaVersion: TransactionExportSchemaVersion,
        },
      });
    },
    [exportMutation, filters, holderId, holderType, query, sortOrder],
  );

  const changeFilters = useCallback((next: WalletFilterState) => {
    setFilters(next);
    setPage(1);
    setSelectedTransaction(null);
  }, []);
  const changePage = useCallback(
    (nextPage: number) => {
      if (nextPage > (search.data?.pages.length ?? 0) && hasNextPage) {
        setPage(nextPage);
        search.fetchNextPage().then(
          (result) => {
            if (result.isError) {
              setPage((current) => Math.max(1, current - 1));
            }
          },
          () => setPage((current) => Math.max(1, current - 1)),
        );
        return;
      }
      setPage(nextPage);
    },
    [hasNextPage, search],
  );
  const changePageSize = useCallback((nextPageSize: number) => {
    setPageSize(nextPageSize);
    setPage(1);
  }, []);
  const selectTransaction = useCallback((transaction: FiatTransaction) => {
    setEarningsSummaryOpenId(null);
    setSelectedTransaction(transaction);
  }, []);
  const changeEarningsSummaryOpen = useCallback(
    (open: boolean) => setEarningsSummaryOpenId(open ? (selectedTransaction?.id ?? null) : null),
    [selectedTransaction?.id],
  );
  const viewAllRecent = useCallback(
    (source: TransactionSource) => {
      setDateRange(AllTimeDateRange);
      changeFilters({
        ...EMPTY_WALLET_FILTER_STATE,
        source: SourceFilters[source.kind],
        // Roblox is filtered by kind alone, and beneficiaries are not a filterable source type.
        sourceIds:
          source.id &&
          (source.kind === 'user' || source.kind === 'group' || source.kind === 'experience')
            ? [source.id]
            : [],
      });
    },
    [changeFilters],
  );
  const chips = useMemo<AppliedFilterChipItem[]>(() => {
    const nextChips: AppliedFilterChipItem[] = [];

    if (filters.transactionIds.length > 0) {
      nextChips.push({
        key: 'transactionIds',
        label: tPendingTranslation(
          'Transaction ID: {list}',
          'Applied Wallet filter chip for transaction identifiers; {list} is the selected identifier list',
          translationKey('Filter.WalletAppliedTransactionIds', TranslationNamespace.Wallet),
          { list: truncateFilterValues(filters.transactionIds) },
        ),
        onRemove: () => changeFilters({ ...filters, transactionIds: [] }),
      });
    }

    if (filters.source !== 'all' || filters.sourceIds.length > 0) {
      const sourceLabel =
        filters.source === 'users'
          ? tPendingTranslation(
              'Users',
              'Filter option for user counterparts',
              translationKey('Label.Users', TranslationNamespace.Wallet),
            )
          : filters.source === 'groups'
            ? tPendingTranslation(
                'Groups',
                'Filter option for group counterparts',
                translationKey('Label.Groups', TranslationNamespace.Wallet),
              )
            : filters.source === 'roblox'
              ? tPendingTranslation(
                  'Roblox',
                  'Filter option for Roblox as counterparty',
                  translationKey('Label.Roblox', TranslationNamespace.Wallet),
                )
              : '';
      const sourceIds = truncateFilterValues(filters.sourceIds);
      nextChips.push({
        key: 'source',
        label:
          filters.source === 'all'
            ? tPendingTranslation(
                'Source: {list}',
                'Applied Wallet filter chip for source identifiers; {list} is the selected identifier list',
                translationKey('Filter.WalletAppliedSourceIds', TranslationNamespace.Wallet),
                { list: sourceIds },
              )
            : filters.sourceIds.length === 0
              ? sourceLabel
              : tPendingTranslation(
                  'From/To: {kind} - {list}',
                  'Applied Wallet filter chip for counterpart identifiers; {kind} is the source kind and {list} is the selected identifier list',
                  translationKey('Filter.WalletAppliedFromToIds', TranslationNamespace.Wallet),
                  { kind: sourceLabel, list: sourceIds },
                ),
        onRemove: () => changeFilters({ ...filters, source: 'all', sourceIds: [] }),
      });
    }

    const selectedTypeLabels = filterConfig.typeOptions
      .filter((option) => {
        switch (option.field) {
          case 'fiatMovementTypes':
            return filters.fiatMovementTypes.includes(option.value);
          case 'earningsSources':
            return filters.earningsSources.includes(option.value);
          case 'virtualTransactionTypes':
            return filters.virtualTransactionTypes.includes(option.value);
          case 'flag':
            return filters[option.value];
        }
        return false;
      })
      .map((option) => option.label);
    if (selectedTypeLabels.length > 0) {
      nextChips.push({
        key: 'types',
        label:
          selectedTypeLabels.length === 1
            ? selectedTypeLabels[0]
            : tPendingTranslation(
                '{count} types selected',
                'Applied Wallet filter chip summarizing multiple selected transaction types; {count} is the number selected',
                translationKey('Filter.WalletTypesSelected', TranslationNamespace.Wallet),
                { count: String(selectedTypeLabels.length) },
              ),
        onRemove: () =>
          changeFilters({
            ...filters,
            fiatMovementTypes: [],
            earningsSources: [],
            virtualTransactionTypes: [],
            virtualRefunds: false,
            fiatAdSpending: false,
          }),
      });
    }

    const selectedAmountLabels = filterConfig.amountOptions
      .filter((option) => filters.amountRangeKeys.includes(option.key))
      .map((option) => option.label);
    if (selectedAmountLabels.length > 0) {
      nextChips.push({
        key: 'amount',
        label:
          selectedAmountLabels.length === 1
            ? selectedAmountLabels[0]
            : tPendingTranslation(
                '{count} amount ranges',
                'Applied Wallet filter chip summarizing multiple amount ranges; {count} is the number selected',
                translationKey('Filter.WalletAmountRangesSelected', TranslationNamespace.Wallet),
                { count: String(selectedAmountLabels.length) },
              ),
        onRemove: () => changeFilters({ ...filters, amountRangeKeys: [] }),
      });
    }

    const selectedStatusLabels = filters.fiatStatuses.map(
      (status) =>
        filterConfig.statusOptions.find((option) => option.value === status)?.label ?? status,
    );
    if (selectedStatusLabels.length > 0) {
      nextChips.push({
        key: 'statuses',
        label: selectedStatusLabels.join(', '),
        onRemove: () => changeFilters({ ...filters, fiatStatuses: [] }),
      });
    }

    return nextChips;
  }, [changeFilters, filterConfig, filters, tPendingTranslation]);
  const pageIsLoading =
    search.isLoading || (search.isFetchingNextPage && search.data?.pages[page - 1] === undefined);

  return (
    <div className='flex width-full flex-col gap-xlarge'>
      <WalletFiltersBar
        sortOrder={sortOrder}
        dateRange={dateRange}
        onSortOrderChange={(next) => {
          setSortOrder(next);
          setPage(1);
        }}
        onDateRangeChange={(next) => {
          setDateRange(next);
          setPage(1);
        }}
        onOpenFilters={() => setFiltersOpen(true)}
        onDownload={download}
        isDownloadDisabled={!queryEnabled}
      />
      <AppliedFiltersChips chips={chips} />
      {totals.isError && (
        <div className='flex flex-col items-start gap-small'>
          <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
            {tPendingTranslation(
              'Transaction totals could not be loaded.',
              'Wallet transaction totals request error',
              translationKey('Error.TransactionTotals', TranslationNamespace.Wallet),
            )}
          </Alert>
          <Button variant='Standard' size='Small' onClick={() => settleQuery(totals.refetch())}>
            {retryLabel}
          </Button>
        </div>
      )}
      {!totals.isError && !search.isError && !hasActiveTransactionFilters(filters) && (
        <>
          {totals.data === undefined && (search.isLoading || totals.isLoading) && (
            <WalletSummaryCards isLoading />
          )}
          {totals.data && (transactions.length > 0 || pageIsLoading) && (
            <WalletSummaryCards totals={totals.data} />
          )}
        </>
      )}
      {search.isError && !pageIsLoading ? (
        <TransactionsErrorState
          message={tPendingTranslation(
            'Wallet transactions could not be loaded.',
            'Wallet transaction search request error',
            translationKey('Error.TransactionSearch', TranslationNamespace.Wallet),
          )}
          retryLabel={retryLabel}
          onRetry={() => settleQuery(search.refetch())}
        />
      ) : !pageIsLoading && transactions.length === 0 && page === 1 ? (
        <TransactionsEmptyState
          showIllustration={!hasActiveTransactionFilters(filters)}
          message={
            hasActiveTransactionFilters(filters)
              ? tPendingTranslation(
                  'No transactions match your filters.',
                  'Empty filtered wallet transaction result',
                  translationKey('Empty.NoFilterMatches', TranslationNamespace.Wallet),
                )
              : tPendingTranslation(
                  'Wallet transactions will appear here.',
                  'Empty wallet transaction history',
                  translationKey('Empty.NoTransactions', TranslationNamespace.Wallet),
                )
          }
        />
      ) : (
        <WalletTransactionsTable
          transactions={transactions}
          page={page}
          pageSize={pageSize}
          hasNextPage={hasNextPage}
          totalCount={totals.data?.transactionCount}
          isLoading={pageIsLoading}
          onPageChange={changePage}
          onPageSizeChange={changePageSize}
          onRelatedVirtualClick={
            onRelatedRobuxClick
              ? (transaction) => onRelatedRobuxClick(transaction.id, [])
              : undefined
          }
          onTransactionClick={selectTransaction}
        />
      )}
      <TransactionFiltersDrawer
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        value={filters}
        config={filterConfig}
        onApply={changeFilters}
        onReset={() => changeFilters(EMPTY_WALLET_FILTER_STATE)}
      />
      <WalletTransactionDetailsSheet
        open={selectedTransaction !== null}
        transaction={selectedDetail}
        recentTransactions={recentTransactions}
        recentLoading={recentSearch.isLoading}
        recentSource={selectedTransaction?.source}
        payoutSources={mappedPayoutSources}
        detailLoading={detail.isLoading}
        detailError={detail.isError}
        payoutLoading={payoutSources.isLoading}
        payoutError={payoutSources.isError}
        payoutHasNextPage={payoutSources.hasNextPage}
        earningsSummary={mappedEarningsSummary}
        earningsSummaryOpen={earningsSummaryOpen}
        earningsSummaryLoading={earningsSummary.isLoading}
        earningsSummaryError={
          earningsSummary.isError || (earningsSummary.isSuccess && mappedEarningsSummary === null)
        }
        onEarningsSummaryOpenChange={changeEarningsSummaryOpen}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedTransaction(null);
          }
        }}
        onRetryDetail={() => settleQuery(detail.refetch())}
        onRetryPayoutSources={() => settleQuery(payoutSources.refetch())}
        onLoadMorePayoutSources={() => settleQuery(payoutSources.fetchNextPage())}
        onViewAllRecent={viewAllRecent}
        linkedTransactions={linked.transactions}
        linkedLoading={linked.isLoading}
        linkedError={linked.isError}
        onRetryLinked={linked.refetchFailed}
        onViewLinked={setSelectedTransaction}
        onViewRelatedRobux={
          onRelatedRobuxClick
            ? () => {
                onRelatedRobuxClick(
                  selectedTransaction?.id ?? '',
                  mappedPayoutSources.map((transaction) => transaction.id),
                );
                setSelectedTransaction(null);
              }
            : undefined
        }
      />
    </div>
  );
};

const WalletTransactionsTab: FC<WalletTransactionsTabProps> = ({
  active,
  initialTransactionIds,
  onRelatedRobuxClick,
}) => {
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();
  const holderType = currentGroup ? HolderType.Group : HolderType.User;
  const holderId = String(currentGroup?.id ?? user?.id ?? '');
  const workspaceKey = `${holderType}:${holderId}:${initialTransactionIds?.join(',') ?? ''}`;
  return (
    <WalletTransactionsWorkspace
      key={workspaceKey}
      active={active}
      holderType={holderType}
      holderId={holderId}
      initialTransactionIds={initialTransactionIds}
      onRelatedRobuxClick={onRelatedRobuxClick}
    />
  );
};

export default WalletTransactionsTab;
