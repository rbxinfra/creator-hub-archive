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
import AirwallexDisclosure from '@modules/creator-wallets/components/AirwallexDisclosure';
import { useWalletTelemetry } from '@modules/creator-wallets/hooks/useWalletTelemetry';
import {
  logWalletTransactionsInteraction,
  type WalletTransactionsAction,
} from '@modules/creator-wallets/utils/walletTelemetry';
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
import { TransactionTab } from '@modules/transactions/types';
import { DefaultPageSize } from '../../constants/pagination';
import useTransactionFiltersUrlState, {
  useIsFirstHolder,
} from '../../hooks/useTransactionFiltersUrlState';
import {
  EMPTY_WALLET_FILTER_STATE,
  type FiatTransaction,
  type TransactionDateRange,
  type WalletFilterState,
} from '../../types';
import { hasActiveTransactionFilters } from '../../utils/transactionFilters';
import { DefaultSortOrder } from '../../utils/transactionFilterUrl';
import {
  mapFiatTransactionDetail,
  mapFiatTransactions,
  mapVirtualTransactions,
  mapWalletPayoutEarnings,
  synthesizeLinkedFiatTransaction,
} from '../../utils/transactionHistoryMapper';
import { buildFiatTransactionQuery } from '../../utils/transactionHistoryQuery';
import { WalletAmountRanges, useWalletFilterConfig } from '../../utils/walletFilterConfig';
import AppliedFiltersChips, { type AppliedFilterChipItem } from '../shared/AppliedFiltersChips';
import type { DownloadRange } from '../shared/DownloadCsvDialog';
import TransactionFiltersDrawer from '../shared/TransactionFiltersDrawer';
import TransactionsEmptyState, { TransactionsErrorState } from '../shared/TransactionsEmptyState';
import WalletFiltersBar from './WalletFiltersBar';
import WalletSummaryCards from './WalletSummaryCards';
import WalletTransactionDetailsSheet from './WalletTransactionDetailsSheet';
import WalletTransactionsTable from './WalletTransactionsTable';

const FilterListMaxLength = 14;
const AllTimeDateRange: TransactionDateRange = { start: null, end: null };
const settleQuery = (request: Promise<unknown>): undefined => {
  request.catch(() => undefined);
  return undefined;
};
const combineLinkedDetails = (results: UseQueryResult<FiatTransactionDetail>[]) => ({
  transactions: results
    .flatMap((result) => {
      const mapped = mapFiatTransactionDetail(result.data);
      return mapped ? [mapped] : [];
    })
    .sort((left, right) => Date.parse(right.issuedAt) - Date.parse(left.issuedAt)),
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
  onRelatedRobuxClick?: (walletTransactionId: string) => void;
}

interface WalletTransactionsWorkspaceProps {
  active: boolean;
  holderType: HolderType;
  holderId: string;
  hydrateFromUrl: boolean;
  initialTransactionIds?: string[];
  onRelatedRobuxClick?: (walletTransactionId: string) => void;
}

const WalletTransactionsWorkspace: FC<WalletTransactionsWorkspaceProps> = ({
  active,
  holderType,
  holderId,
  hydrateFromUrl,
  initialTransactionIds,
  onRelatedRobuxClick,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const track = useWalletTelemetry();
  const logInteraction = useCallback(
    (action: WalletTransactionsAction) =>
      track(logWalletTransactionsInteraction, { tab: 'wallet', action }),
    [track],
  );
  const filterConfig = useWalletFilterConfig();
  const [selectedTransaction, setSelectedTransaction] = useState<FiatTransaction | null>(null);
  const [page, setPage] = useState(1);
  const {
    filters,
    setFilters,
    dateRange,
    setDateRange,
    sortOrder,
    setSortOrder,
    pageSize,
    setPageSize,
  } = useTransactionFiltersUrlState({
    tab: TransactionTab.Wallet,
    config: filterConfig,
    active,
    hydrateFromUrl,
    onUrlStateChange: () => {
      setPage(1);
      setSelectedTransaction(null);
    },
    initialState: initialTransactionIds?.length
      ? {
          filters: { ...EMPTY_WALLET_FILTER_STATE, transactionIds: initialTransactionIds },
          dateRange: AllTimeDateRange,
          sortOrder: DefaultSortOrder,
          pageSize: DefaultPageSize,
        }
      : undefined,
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [earningsSummaryOpenId, setEarningsSummaryOpenId] = useState<string | null>(null);
  const enabled = active && holderId.length > 0;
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
  const search = useInfiniteSearchFiatTransactions(searchParams, { enabled });
  const totalsParams = useMemo(
    () => ({ holderType, holderId, request: { query } }),
    [holderId, holderType, query],
  );
  const totals = useFiatTransactionTotals(totalsParams, { enabled });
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
  const transactions = useMemo(
    () => mapFiatTransactions(search.data?.pages[page - 1]?.transactions),
    [page, search.data],
  );
  const selectedDetail = useMemo(
    () => mapFiatTransactionDetail(detail.data) ?? selectedTransaction,
    [detail.data, selectedTransaction],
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
  // A row synthesized from a linked summary has no source count until its detail loads.
  const payoutSources = useInfiniteListVirtualTransactionsByFiat(payoutParams, {
    enabled:
      enabled &&
      selectedTransaction !== null &&
      (selectedDetail?.relatedVirtualTransactionCount ?? 0) > 0,
  });
  const inlineLinkedTransactions = useMemo(
    () =>
      selectedDetail?.linkedTransactions?.map((item) =>
        synthesizeLinkedFiatTransaction(selectedDetail, item),
      ),
    [selectedDetail],
  );
  const linkedParams = useMemo(
    () =>
      inlineLinkedTransactions
        ? []
        : (selectedDetail?.linkedTransactionIds ?? []).map((transactionId) => ({
            holderType,
            holderId,
            transactionId,
          })),
    [holderId, holderType, inlineLinkedTransactions, selectedDetail?.linkedTransactionIds],
  );
  const linked = useFiatTransactionDetails(linkedParams, { enabled }, combineLinkedDetails);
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
  const hasNextPage = page < (search.data?.pages.length ?? 0) || search.hasNextPage;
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
          },
          format: ExportFormat.Csv,
          schemaVersion: TransactionExportSchemaVersion,
        },
      });
    },
    [exportMutation, filters, holderId, holderType, query, sortOrder],
  );

  const changeFilters = useCallback(
    (next: WalletFilterState) => {
      setFilters(next);
      setPage(1);
      setSelectedTransaction(null);
      logInteraction('filter_apply');
    },
    [logInteraction, setFilters],
  );
  const changePage = useCallback(
    (nextPage: number) => {
      logInteraction('page_change');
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
    [hasNextPage, logInteraction, search],
  );
  const changePageSize = useCallback(
    (nextPageSize: number) => {
      setPageSize(nextPageSize);
      setPage(1);
    },
    [setPageSize],
  );
  const selectTransaction = useCallback((transaction: FiatTransaction) => {
    setEarningsSummaryOpenId(null);
    setSelectedTransaction(transaction);
  }, []);
  const openLinkedTransaction = useCallback(
    (parentTransaction: FiatTransaction, linkedTransactionId: string) => {
      const linkedSummary = parentTransaction.linkedTransactions?.find(
        (item) => item.id === linkedTransactionId,
      );
      const existing = transactions.find((item) => item.id === linkedTransactionId);
      if (existing) {
        selectTransaction(
          existing.paidAt === undefined && linkedSummary?.paidAt !== undefined
            ? { ...existing, paidAt: linkedSummary.paidAt }
            : existing,
        );
        return;
      }
      if (linkedSummary) {
        selectTransaction(synthesizeLinkedFiatTransaction(parentTransaction, linkedSummary));
      }
    },
    [selectTransaction, transactions],
  );
  const selectLinkedFromSheet = useCallback(
    (linkedRow: FiatTransaction) => {
      if (
        linkedRow.linkedTransactions !== undefined ||
        linkedRow.linkedTransactionIds !== undefined
      ) {
        selectTransaction(linkedRow);
        return;
      }
      const existing = transactions.find((item) => item.id === linkedRow.id);
      selectTransaction(
        existing
          ? {
              ...existing,
              ...(existing.paidAt === undefined && linkedRow.paidAt !== undefined
                ? { paidAt: linkedRow.paidAt }
                : {}),
            }
          : linkedRow,
      );
    },
    [selectTransaction, transactions],
  );
  const changeEarningsSummaryOpen = useCallback(
    (open: boolean) => setEarningsSummaryOpenId(open ? (selectedTransaction?.id ?? null) : null),
    [selectedTransaction?.id],
  );
  const openRelatedRobux = useCallback(
    (transaction: FiatTransaction) => onRelatedRobuxClick?.(transaction.id),
    [onRelatedRobuxClick],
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

    const selectedTypeLabels = filterConfig.typeOptions
      .filter(
        (option) =>
          option.field === 'fiatMovementTypes' && filters.fiatMovementTypes.includes(option.value),
      )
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
        onRemove: () => changeFilters({ ...filters, fiatMovementTypes: [] }),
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
          logInteraction('filter_apply');
        }}
        onOpenFilters={() => setFiltersOpen(true)}
        onDownload={download}
        isDownloadDisabled={!enabled}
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
          onRelatedVirtualClick={onRelatedRobuxClick ? openRelatedRobux : undefined}
          onLinkedTransactionClick={openLinkedTransaction}
          onTransactionClick={selectTransaction}
        />
      )}
      <AirwallexDisclosure />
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
        linkedTransactions={inlineLinkedTransactions ?? linked.transactions}
        linkedLoading={inlineLinkedTransactions ? false : linked.isLoading}
        linkedError={inlineLinkedTransactions ? false : linked.isError}
        onRetryLinked={linked.refetchFailed}
        onViewLinked={selectLinkedFromSheet}
        onViewRelatedRobux={
          onRelatedRobuxClick
            ? () => {
                onRelatedRobuxClick(selectedTransaction?.id ?? '');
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
  const holderKey = `${holderType}:${holderId}`;
  const hydrateFromUrl = useIsFirstHolder(holderKey, holderId.length > 0);
  const workspaceKey = `${holderKey}:${initialTransactionIds?.join(',') ?? ''}`;
  return (
    <WalletTransactionsWorkspace
      key={workspaceKey}
      active={active}
      holderType={holderType}
      holderId={holderId}
      hydrateFromUrl={hydrateFromUrl}
      initialTransactionIds={initialTransactionIds}
      onRelatedRobuxClick={onRelatedRobuxClick}
    />
  );
};

export default WalletTransactionsTab;
