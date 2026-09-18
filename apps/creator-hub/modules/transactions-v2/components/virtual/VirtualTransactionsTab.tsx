import { type FC, useCallback, useMemo, useState } from 'react';
import {
  ExportFormat,
  HolderType,
  TransactionSurface,
} from '@rbx/client-transaction-history-api/v1';
import { Alert, Button, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { www } from '@modules/miscellaneous/urls';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import {
  useCreateTransactionExport,
  useFiatTransactionDetail,
  useInfiniteListVirtualTransactionsByFiat,
  useInfiniteSearchVirtualTransactions,
  useVirtualTransactionDetail,
  useVirtualTransactionTotals,
} from '@modules/react-query/transactionHistory/transactionHistoryQueries';
import {
  EMPTY_WALLET_FILTER_STATE,
  type TransactionDateRange,
  type TransactionSortOrder,
  type VirtualTransaction,
  type WalletFilterState,
} from '../../types';
import { hasActiveTransactionFilters } from '../../utils/transactionFilters';
import {
  mapFiatTransactionDetail,
  mapVirtualTransactionDetail,
  mapVirtualTransactions,
} from '../../utils/transactionHistoryMapper';
import { buildVirtualTransactionQuery } from '../../utils/transactionHistoryQuery';
import { VirtualAmountRanges, useVirtualFilterConfig } from '../../utils/virtualFilterConfig';
import AppliedFiltersChips, { type AppliedFilterChipItem } from '../shared/AppliedFiltersChips';
import type { DownloadRange } from '../shared/DownloadCsvDialog';
import TransactionFiltersDrawer from '../shared/TransactionFiltersDrawer';
import TransactionsEmptyState, {
  TransactionsErrorState,
  TransactionsLoadingState,
} from '../shared/TransactionsEmptyState';
import WalletFiltersBar, { getDefaultWalletDateRange } from '../wallet/WalletFiltersBar';
import VirtualSummaryCards from './VirtualSummaryCards';
import VirtualTransactionDetailsSheet from './VirtualTransactionDetailsSheet';
import VirtualTransactionsTable from './VirtualTransactionsTable';

const DefaultPageSize = 10;
const FilterListMaxLength = 14;
const AllTimeDateRange: TransactionDateRange = { start: null, end: null };
const settleQuery = (request: Promise<unknown>): undefined => {
  request.catch(() => undefined);
  return undefined;
};
const truncateFilterValues = (values: readonly string[]): string => {
  const joined = values.join(', ');
  return joined.length <= FilterListMaxLength ? joined : `${joined.slice(0, FilterListMaxLength)}…`;
};

export interface VirtualTransactionsTabProps {
  active: boolean;
  initialTransactionIds?: string[];
  walletTransactionId?: string | null;
  onClearWalletTransactionId?: () => void;
  onViewWalletTransaction?: (walletTransactionId: string) => void;
}

interface VirtualTransactionsWorkspaceProps {
  active: boolean;
  holderType: HolderType;
  holderId: string;
  initialTransactionIds?: string[];
  walletTransactionId?: string | null;
  onClearWalletTransactionId?: () => void;
  onViewWalletTransaction?: (walletTransactionId: string) => void;
}

const VirtualTransactionsWorkspace: FC<VirtualTransactionsWorkspaceProps> = ({
  active,
  holderType,
  holderId,
  initialTransactionIds,
  walletTransactionId,
  onClearWalletTransactionId,
  onViewWalletTransaction,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const filterConfig = useVirtualFilterConfig();
  const [sortOrder, setSortOrder] = useState<TransactionSortOrder>('date_desc');
  const [dateRange, setDateRange] = useState<TransactionDateRange>(() =>
    initialTransactionIds?.length || walletTransactionId
      ? AllTimeDateRange
      : getDefaultWalletDateRange(),
  );
  const [filters, setFilters] = useState<WalletFilterState>(() => ({
    ...EMPTY_WALLET_FILTER_STATE,
    transactionIds: walletTransactionId ? [] : (initialTransactionIds ?? []),
  }));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<VirtualTransaction | null>(null);
  const [isBannerVisible, setIsBannerVisible] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DefaultPageSize);
  const enabled = active && holderId.length > 0;
  const exportMutation = useCreateTransactionExport();
  const query = useMemo(
    () => buildVirtualTransactionQuery(filters, dateRange, sortOrder, VirtualAmountRanges),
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
  const isWalletPayoutView = Boolean(walletTransactionId);
  const search = useInfiniteSearchVirtualTransactions(searchParams, {
    enabled: enabled && !isWalletPayoutView,
  });
  const payoutParams = useMemo(
    () => ({
      holderType,
      holderId,
      transactionId: walletTransactionId ?? '',
      request: { page: { limit: pageSize } },
    }),
    [holderId, holderType, pageSize, walletTransactionId],
  );
  const payoutSearch = useInfiniteListVirtualTransactionsByFiat(payoutParams, {
    enabled: enabled && isWalletPayoutView,
  });
  const totalsParams = useMemo(
    () => ({ holderType, holderId, request: { query } }),
    [holderId, holderType, query],
  );
  const totals = useVirtualTransactionTotals(totalsParams, {
    enabled: enabled && !isWalletPayoutView,
  });
  const detailParams = useMemo(
    () => ({
      holderType,
      holderId,
      transactionId: selectedTransaction?.id ?? '',
    }),
    [holderId, holderType, selectedTransaction?.id],
  );
  const detail = useVirtualTransactionDetail(detailParams, {
    enabled: enabled && selectedTransaction !== null,
  });
  const mappedSelectedDetail = useMemo(
    () => mapVirtualTransactionDetail(detail.data) ?? selectedTransaction,
    [detail.data, selectedTransaction],
  );
  const linkedWalletDetailParams = useMemo(
    () => ({
      holderType,
      holderId,
      transactionId:
        mappedSelectedDetail?.walletPayout?.status === 'paid'
          ? mappedSelectedDetail.walletPayout.transactionId
          : '',
    }),
    [holderId, holderType, mappedSelectedDetail],
  );
  const linkedWalletDetail = useFiatTransactionDetail(linkedWalletDetailParams, {
    enabled:
      enabled &&
      mappedSelectedDetail?.walletPayout?.status === 'paid' &&
      mappedSelectedDetail.walletPayout.transactionId.length > 0,
  });
  const transactions = useMemo(
    () =>
      mapVirtualTransactions(
        isWalletPayoutView
          ? payoutSearch.data?.pages[page - 1]?.items?.flatMap((item) =>
              item.transaction ? [item.transaction] : [],
            )
          : search.data?.pages[page - 1]?.transactions,
      ),
    [isWalletPayoutView, page, payoutSearch.data?.pages, search.data?.pages],
  );
  const selectedDetail = useMemo(() => {
    const paidAt = mapFiatTransactionDetail(linkedWalletDetail.data)?.paidAt;
    if (!mappedSelectedDetail?.walletPayout || !paidAt) {
      return mappedSelectedDetail;
    }
    return {
      ...mappedSelectedDetail,
      walletPayout: {
        ...mappedSelectedDetail.walletPayout,
        paidAt,
      },
    };
  }, [linkedWalletDetail.data, mappedSelectedDetail]);
  const hasNextPage =
    (isWalletPayoutView
      ? payoutSearch.data?.pages[page - 1]?.pageInfo?.hasMore
      : search.data?.pages[page - 1]?.pageInfo?.hasMore) === true;
  const retryLabel = tPendingTranslation(
    'Try again',
    'Retry a Robux transaction request',
    translationKey('Action.RetryRobux', TranslationNamespace.Wallet),
  );

  const changeFilters = useCallback((next: WalletFilterState) => {
    setFilters(next);
    setPage(1);
    setSelectedTransaction(null);
  }, []);
  const changePage = useCallback(
    (nextPage: number) => {
      const loadedPageCount = isWalletPayoutView
        ? (payoutSearch.data?.pages.length ?? 0)
        : (search.data?.pages.length ?? 0);
      if (nextPage > loadedPageCount && hasNextPage) {
        setPage(nextPage);
        const nextPageRequest = isWalletPayoutView
          ? payoutSearch.fetchNextPage()
          : search.fetchNextPage();
        nextPageRequest.then(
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
    [hasNextPage, isWalletPayoutView, payoutSearch, search],
  );
  const changePageSize = useCallback((nextPageSize: number) => {
    setPageSize(nextPageSize);
    setPage(1);
  }, []);
  const viewAllRecent = useCallback(
    (source: VirtualTransaction['source']) => {
      setDateRange(AllTimeDateRange);
      changeFilters({
        ...EMPTY_WALLET_FILTER_STATE,
        source:
          source.kind === 'user'
            ? 'users'
            : source.kind === 'group' || source.kind === 'experience'
              ? 'groups'
              : 'roblox',
        sourceIds: source.id ? [source.id] : [],
      });
      setSelectedTransaction(null);
    },
    [changeFilters],
  );
  const chips = useMemo<AppliedFilterChipItem[]>(() => {
    const nextChips: AppliedFilterChipItem[] = [];

    if (walletTransactionId) {
      nextChips.push({
        key: 'wallet-transaction-id',
        label: tPendingTranslation(
          'Wallet transaction ID: {id}',
          'Applied filter chip for a wallet payout drill-down; {id} is the wallet transaction identifier',
          translationKey('Filter.AppliedWalletTransactionId', TranslationNamespace.Wallet),
          { id: walletTransactionId },
        ),
        onRemove: () => onClearWalletTransactionId?.(),
      });
    }

    if (filters.transactionIds.length > 0) {
      nextChips.push({
        key: 'transactionIds',
        label: tPendingTranslation(
          'Transaction ID: {list}',
          'Applied Robux filter chip for transaction identifiers; {list} is the selected identifier list',
          translationKey('Filter.RobuxAppliedTransactionIds', TranslationNamespace.Wallet),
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
                'Applied Robux filter chip for source identifiers; {list} is the selected identifier list',
                translationKey('Filter.RobuxAppliedSourceIds', TranslationNamespace.Wallet),
                { list: sourceIds },
              )
            : filters.sourceIds.length === 0
              ? sourceLabel
              : tPendingTranslation(
                  'From/To: {kind} - {list}',
                  'Applied Robux filter chip for counterpart identifiers; {kind} is the source kind and {list} is the selected identifier list',
                  translationKey('Filter.RobuxAppliedFromToIds', TranslationNamespace.Wallet),
                  { kind: sourceLabel, list: sourceIds },
                ),
        onRemove: () => changeFilters({ ...filters, source: 'all', sourceIds: [] }),
      });
    }

    const selectedTypeLabels = filterConfig.typeOptions
      .filter(
        (option) =>
          option.field === 'virtualTransactionTypes' &&
          filters.virtualTransactionTypes.includes(option.value),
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
                'Applied Robux filter chip summarizing multiple selected transaction types; {count} is the number selected',
                translationKey('Filter.RobuxTypesSelected', TranslationNamespace.Wallet),
                { count: String(selectedTypeLabels.length) },
              ),
        onRemove: () => changeFilters({ ...filters, virtualTransactionTypes: [] }),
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
                'Applied Robux filter chip summarizing multiple amount ranges; {count} is the number selected',
                translationKey('Filter.RobuxAmountRangesSelected', TranslationNamespace.Wallet),
                { count: String(selectedAmountLabels.length) },
              ),
        onRemove: () => changeFilters({ ...filters, amountRangeKeys: [] }),
      });
    }

    const selectedStatusLabels = filters.virtualStatuses.map(
      (status) =>
        filterConfig.statusOptions.find((option) => option.value === status)?.label ?? status,
    );
    if (selectedStatusLabels.length > 0) {
      nextChips.push({
        key: 'statuses',
        label: selectedStatusLabels.join(', '),
        onRemove: () => changeFilters({ ...filters, virtualStatuses: [] }),
      });
    }

    return nextChips;
  }, [
    changeFilters,
    filterConfig,
    filters,
    onClearWalletTransactionId,
    tPendingTranslation,
    walletTransactionId,
  ]);
  const pageIsLoading = isWalletPayoutView
    ? payoutSearch.isLoading ||
      (payoutSearch.isFetchingNextPage && payoutSearch.data?.pages[page - 1] === undefined)
    : search.isLoading || (search.isFetchingNextPage && search.data?.pages[page - 1] === undefined);
  const pageIsError = isWalletPayoutView ? payoutSearch.isError : search.isError;
  const download = useCallback(
    (range: DownloadRange, idempotencyKey: string) => {
      const exportQuery =
        range === 'all'
          ? buildVirtualTransactionQuery(filters, AllTimeDateRange, sortOrder, VirtualAmountRanges)
          : query;
      return exportMutation.mutateAsync({
        holderType,
        holderId,
        idempotencyKey,
        request: {
          surface: TransactionSurface.Virtual,
          query: {
            virtualFilter: exportQuery.filter,
            virtualTransactionTypes: exportQuery.virtualTransactionTypes,
          },
          format: ExportFormat.Csv,
        },
      });
    },
    [exportMutation, filters, holderId, holderType, query, sortOrder],
  );

  return (
    <div className='flex width-full flex-col gap-large'>
      {isBannerVisible && (
        <Alert
          variant='Feedback'
          severity='Info'
          className='!stroke-system-emphasis [&>div:first-child]:!bg-[rgb(from_var(--color-system-emphasis)_r_g_b/0.05)] [&>div:nth-child(2)]:items-center [&>div:nth-child(2)>div:first-child_[data-testid=foundation-web-icon]]:!size-[var(--icon-size-large)] [&_.foundation-web-close-affordance_[data-testid=foundation-web-icon]]:!size-[var(--icon-size-small)]'
          closeLabel={tPendingTranslation(
            'Dismiss banner',
            'Accessible label for dismissing the personal transactions banner',
            translationKey('Aria.DismissPersonalTransactions', TranslationNamespace.Wallet),
          )}
          onDismiss={() => setIsBannerVisible(false)}>
          <span className='inline-flex items-baseline gap-xsmall'>
            <span className='text-label-medium content-emphasis'>
              {tPendingTranslation(
                'Looking for your personal purchases?',
                'Prompt directing creators to their personal purchase history',
                translationKey('Label.PersonalPurchasesQuestion', TranslationNamespace.Wallet),
              )}
            </span>
            <span aria-hidden='true'>·</span>
            <span className='text-body-medium content-default'>
              <Link
                href={www.getTransactionsUrl()}
                target='_blank'
                rel='noopener noreferrer'
                variant='Inline'
                color='Standard'
                underline='always'
                isExternal={false}>
                {tPendingTranslation(
                  'Go to roblox.com/transactions',
                  'Link directing creators to their personal transactions page',
                  translationKey('Action.GoToPersonalTransactions', TranslationNamespace.Wallet),
                )}
              </Link>
            </span>
          </span>
        </Alert>
      )}
      {!isWalletPayoutView && (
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
          isDownloadDisabled={!enabled}
        />
      )}
      <AppliedFiltersChips chips={chips} />
      {!isWalletPayoutView && totals.isError && (
        <div className='flex flex-col items-start gap-small'>
          <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
            {tPendingTranslation(
              'Transaction totals could not be loaded.',
              'Robux transaction totals request error',
              translationKey('Error.RobuxTotals', TranslationNamespace.Wallet),
            )}
          </Alert>
          <Button variant='Standard' size='Small' onClick={() => settleQuery(totals.refetch())}>
            {retryLabel}
          </Button>
        </div>
      )}
      {totals.data &&
        !isWalletPayoutView &&
        !totals.isError &&
        transactions.length > 0 &&
        !hasActiveTransactionFilters(filters) && <VirtualSummaryCards totals={totals.data} />}
      {pageIsLoading ? (
        <TransactionsLoadingState
          label={tPendingTranslation(
            'Loading Robux transactions',
            'Robux transaction search loading label',
            translationKey('Loading.RobuxTransactions', TranslationNamespace.Wallet),
          )}
        />
      ) : pageIsError ? (
        <TransactionsErrorState
          message={tPendingTranslation(
            'Robux transactions could not be loaded.',
            'Robux transaction search request error',
            translationKey('Error.RobuxSearch', TranslationNamespace.Wallet),
          )}
          retryLabel={retryLabel}
          onRetry={() =>
            settleQuery(isWalletPayoutView ? payoutSearch.refetch() : search.refetch())
          }
        />
      ) : transactions.length === 0 && page === 1 && !hasNextPage ? (
        <TransactionsEmptyState
          showIllustration={!hasActiveTransactionFilters(filters) && !isWalletPayoutView}
          message={
            hasActiveTransactionFilters(filters) || isWalletPayoutView
              ? tPendingTranslation(
                  'No transactions match your filters.',
                  'Empty filtered Robux transaction result',
                  translationKey('Empty.NoRobuxMatches', TranslationNamespace.Wallet),
                )
              : tPendingTranslation(
                  'Robux transactions will appear here.',
                  'Empty Robux transaction history',
                  translationKey('Empty.NoRobuxTransactions', TranslationNamespace.Wallet),
                )
          }
        />
      ) : (
        <VirtualTransactionsTable
          transactions={transactions}
          page={page}
          pageSize={pageSize}
          hasNextPage={hasNextPage}
          onPageChange={changePage}
          onPageSizeChange={changePageSize}
          onTransactionClick={setSelectedTransaction}
          onRelatedItemClick={setSelectedTransaction}
        />
      )}
      {!isWalletPayoutView && (
        <TransactionFiltersDrawer
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          value={filters}
          config={filterConfig}
          onApply={changeFilters}
          onReset={() => changeFilters(EMPTY_WALLET_FILTER_STATE)}
        />
      )}
      <VirtualTransactionDetailsSheet
        open={selectedTransaction !== null}
        transaction={selectedDetail}
        transactions={transactions}
        loading={detail.isLoading}
        error={detail.isError}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedTransaction(null);
          }
        }}
        onRetry={() => settleQuery(detail.refetch())}
        onViewAll={viewAllRecent}
        onViewWalletTransaction={onViewWalletTransaction}
      />
    </div>
  );
};

const VirtualTransactionsTab: FC<VirtualTransactionsTabProps> = ({
  active,
  initialTransactionIds,
  walletTransactionId,
  onClearWalletTransactionId,
  onViewWalletTransaction,
}) => {
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();
  const holderType = currentGroup ? HolderType.Group : HolderType.User;
  const holderId = String(currentGroup?.id ?? user?.id ?? '');
  const workspaceKey = `${holderType}:${holderId}:${walletTransactionId ?? ''}:${
    initialTransactionIds?.join(',') ?? ''
  }`;
  return (
    <VirtualTransactionsWorkspace
      key={workspaceKey}
      active={active}
      holderType={holderType}
      holderId={holderId}
      initialTransactionIds={initialTransactionIds}
      walletTransactionId={walletTransactionId}
      onClearWalletTransactionId={onClearWalletTransactionId}
      onViewWalletTransaction={onViewWalletTransaction}
    />
  );
};

export default VirtualTransactionsTab;
