import { type FC, useCallback, useId, useMemo, useState } from 'react';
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
import { TransactionExportSchemaVersion } from '@modules/clients/transactionHistory';
import { useWalletTelemetry } from '@modules/creator-wallets/hooks/useWalletTelemetry';
import {
  logWalletTransactionsInteraction,
  type WalletTransactionsAction,
} from '@modules/creator-wallets/utils/walletTelemetry';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { www } from '@modules/miscellaneous/urls';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import {
  useCreateTransactionExport,
  useFiatTransactionDetail,
  useInfiniteListVirtualTransactionsByFiat,
  useSearchVirtualTransactions,
  useVirtualTransactionDetail,
  useVirtualTransactionTotals,
} from '@modules/react-query/transactionHistory/transactionHistoryQueries';
import { TransactionTab } from '@modules/transactions/types';
import { DefaultPageSize } from '../../constants/pagination';
import useTransactionFiltersUrlState, {
  useIsFirstHolder,
} from '../../hooks/useTransactionFiltersUrlState';
import useWalletTransactionsAccess from '../../hooks/useWalletTransactionsAccess';
import {
  EMPTY_WALLET_FILTER_STATE,
  type TransactionDateRange,
  type VirtualTransaction,
  type WalletFilterState,
} from '../../types';
import {
  hasActiveTransactionFilters,
  sameSourceFilters,
  virtualFiltersMatchNothing,
} from '../../utils/transactionFilters';
import { DefaultSortOrder } from '../../utils/transactionFilterUrl';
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
import TransactionsEmptyState, { TransactionsErrorState } from '../shared/TransactionsEmptyState';
import WalletFiltersBar from '../wallet/WalletFiltersBar';
import VirtualSummaryCards from './VirtualSummaryCards';
import VirtualTransactionDetailsSheet from './VirtualTransactionDetailsSheet';
import VirtualTransactionsTable from './VirtualTransactionsTable';

const FilterListMaxLength = 14;
const AllTimeDateRange: TransactionDateRange = { start: null, end: null };
const InitialVirtualPage = { number: 1 } as const;
// One more than the sheet shows, since the open transaction is usually among the results.
const RecentTransactionsLimit = 4;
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
  walletTransactionId?: string | null;
  onClearWalletTransactionId?: () => void;
  onViewWalletTransaction?: (walletTransactionId: string) => void;
}

interface VirtualTransactionsWorkspaceProps {
  active: boolean;
  holderType: HolderType;
  holderId: string;
  hydrateFromUrl: boolean;
  walletTransactionId?: string | null;
  onClearWalletTransactionId?: () => void;
  onViewWalletTransaction?: (walletTransactionId: string) => void;
}

const VirtualTransactionsWorkspace: FC<VirtualTransactionsWorkspaceProps> = ({
  active,
  holderType,
  holderId,
  hydrateFromUrl,
  walletTransactionId,
  onClearWalletTransactionId,
  onViewWalletTransaction,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const track = useWalletTelemetry();
  const logInteraction = useCallback(
    (action: WalletTransactionsAction) =>
      track(logWalletTransactionsInteraction, { tab: 'robux', action }),
    [track],
  );
  const { hasWalletTransactions } = useWalletTransactionsAccess();
  const filterConfig = useVirtualFilterConfig();
  const [selectedTransaction, setSelectedTransaction] = useState<VirtualTransaction | null>(null);
  const [virtualPage, setVirtualPage] = useState<{
    number: number;
    cursor?: string;
    previous?: true;
    asOfTime?: Date;
  }>(InitialVirtualPage);
  const [sessionEpoch, setSessionEpoch] = useState(0);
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
    tab: TransactionTab.Robux,
    config: filterConfig,
    active,
    disabled: Boolean(walletTransactionId),
    hydrateFromUrl,
    onUrlStateChange: () => {
      setVirtualPage(InitialVirtualPage);
      setSessionEpoch((current) => current + 1);
      setSelectedTransaction(null);
    },
    initialState: walletTransactionId
      ? {
          filters: EMPTY_WALLET_FILTER_STATE,
          dateRange: AllTimeDateRange,
          sortOrder: DefaultSortOrder,
          pageSize: DefaultPageSize,
        }
      : undefined,
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isBannerVisible, setIsBannerVisible] = useState(true);
  const [previousActive, setPreviousActive] = useState(active);
  if (active !== previousActive) {
    setPreviousActive(active);
    if (!active) {
      setVirtualPage(InitialVirtualPage);
      setSessionEpoch((current) => current + 1);
    }
  }
  const componentSessionId = useId();
  const sessionKey = `${componentSessionId}:${sessionEpoch}`;
  const page = virtualPage.number;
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
      request: {
        query,
        page: {
          limit: pageSize,
          ...(virtualPage.cursor === undefined
            ? {}
            : {
                cursor: virtualPage.cursor,
                ...(virtualPage.previous === true ? { previous: true } : {}),
              }),
        },
        ...(virtualPage.cursor !== undefined && virtualPage.asOfTime !== undefined
          ? { asOfTime: virtualPage.asOfTime }
          : {}),
      },
    }),
    [holderId, holderType, pageSize, query, virtualPage],
  );
  const isWalletPayoutView = Boolean(walletTransactionId);
  const matchesNothing = !isWalletPayoutView && virtualFiltersMatchNothing(filters);
  const searchEnabled = enabled && !isWalletPayoutView && !matchesNothing;
  const search = useSearchVirtualTransactions(searchParams, {
    enabled: searchEnabled,
    sessionKey,
  });
  const snapshotTime = virtualPage.asOfTime ?? search.data?.asOfTime;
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
  const payoutWalletDetailParams = useMemo(
    () => ({
      holderType,
      holderId,
      transactionId: walletTransactionId ?? '',
    }),
    [holderId, holderType, walletTransactionId],
  );
  const payoutWalletDetail = useFiatTransactionDetail(payoutWalletDetailParams, {
    enabled: enabled && isWalletPayoutView,
  });
  const payoutWalletDisplayId =
    mapFiatTransactionDetail(payoutWalletDetail.data)?.displayId ?? walletTransactionId;
  const totalsParams = useMemo(
    () => ({
      holderType,
      holderId,
      request: { query, ...(snapshotTime === undefined ? {} : { asOfTime: snapshotTime }) },
    }),
    [holderId, holderType, query, snapshotTime],
  );
  const totals = useVirtualTransactionTotals(totalsParams, {
    enabled: searchEnabled && snapshotTime !== undefined,
  });
  const selectedIssuedAt = selectedTransaction?.issuedAt;
  const detailParams = useMemo(
    () => ({
      holderType,
      holderId,
      transactionId: selectedTransaction?.id ?? '',
      ...(!isWalletPayoutView && snapshotTime !== undefined ? { asOfTime: snapshotTime } : {}),
      ...(selectedIssuedAt === undefined ? {} : { issuedAt: new Date(selectedIssuedAt) }),
    }),
    [
      holderId,
      holderType,
      isWalletPayoutView,
      selectedIssuedAt,
      selectedTransaction?.id,
      snapshotTime,
    ],
  );
  const detail = useVirtualTransactionDetail(detailParams, {
    enabled:
      enabled && selectedTransaction !== null && (isWalletPayoutView || snapshotTime !== undefined),
  });
  const mappedSelectedDetail = useMemo(
    () => mapVirtualTransactionDetail(detail.data) ?? selectedTransaction,
    [detail.data, selectedTransaction],
  );
  const recentFilters = useMemo(
    () => (selectedTransaction ? sameSourceFilters(selectedTransaction.source) : null),
    [selectedTransaction],
  );
  const recentParams = useMemo(
    () => ({
      holderType,
      holderId,
      request: {
        query: buildVirtualTransactionQuery(
          recentFilters ?? EMPTY_WALLET_FILTER_STATE,
          AllTimeDateRange,
          'date_desc',
          VirtualAmountRanges,
        ),
        page: { limit: RecentTransactionsLimit },
      },
    }),
    [holderId, holderType, recentFilters],
  );
  const recentSearch = useSearchVirtualTransactions(recentParams, {
    enabled: enabled && recentFilters !== null,
    sessionKey: `${sessionKey}:recent`,
  });
  const recentTransactions = useMemo(
    () => (recentFilters === null ? [] : mapVirtualTransactions(recentSearch.data?.transactions)),
    [recentFilters, recentSearch.data?.transactions],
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
    enabled: enabled && mappedSelectedDetail?.walletPayout?.status === 'paid',
  });
  const transactions = useMemo(
    () =>
      matchesNothing
        ? []
        : mapVirtualTransactions(
            isWalletPayoutView
              ? payoutSearch.data?.pages[page - 1]?.items?.flatMap((item) =>
                  item.transaction ? [item.transaction] : [],
                )
              : search.data?.transactions,
          ),
    [isWalletPayoutView, matchesNothing, page, payoutSearch.data?.pages, search.data?.transactions],
  );
  const selectedDetail = useMemo(() => {
    const mappedLinkedWallet = mapFiatTransactionDetail(linkedWalletDetail.data);
    const paidAt = mappedLinkedWallet?.paidAt;
    const displayId = mappedLinkedWallet?.displayId;
    if (
      mappedSelectedDetail?.walletPayout?.status !== 'paid' ||
      (paidAt === undefined && displayId === undefined)
    ) {
      return mappedSelectedDetail;
    }
    return {
      ...mappedSelectedDetail,
      walletPayout: {
        ...mappedSelectedDetail.walletPayout,
        ...(displayId === undefined ? {} : { displayId }),
        ...(paidAt === undefined ? {} : { paidAt }),
      },
    };
  }, [linkedWalletDetail.data, mappedSelectedDetail]);
  const hasNextPage =
    !matchesNothing &&
    (isWalletPayoutView
      ? payoutSearch.data?.pages[page - 1]?.pageInfo?.hasMore
      : search.data?.pageInfo?.hasMore) === true;
  const hasPreviousPage = isWalletPayoutView
    ? page > 1
    : page > 1 && Boolean(search.data?.pageInfo?.previousCursor);
  const retryLabel = tPendingTranslation(
    'Try again',
    'Retry a Robux transaction request',
    translationKey('Action.RetryRobux', TranslationNamespace.Wallet),
  );

  const changeFilters = useCallback(
    (next: WalletFilterState) => {
      setFilters(next);
      setVirtualPage(InitialVirtualPage);
      setSessionEpoch((current) => current + 1);
      setSelectedTransaction(null);
      logInteraction('filter_apply');
    },
    [logInteraction, setFilters],
  );
  const changePayoutPage = useCallback(
    (nextPage: number) => {
      logInteraction('page_change');
      const loadedPageCount = payoutSearch.data?.pages.length ?? 0;
      if (nextPage > loadedPageCount && hasNextPage) {
        setVirtualPage({ number: nextPage });
        const nextPageRequest = payoutSearch.fetchNextPage();
        nextPageRequest.then(
          (result) => {
            if (result.isError) {
              setVirtualPage((current) => ({ number: Math.max(1, current.number - 1) }));
            }
          },
          () => setVirtualPage((current) => ({ number: Math.max(1, current.number - 1) })),
        );
        return;
      }
      setVirtualPage({ number: nextPage });
    },
    [hasNextPage, logInteraction, payoutSearch],
  );
  const previousPayoutPage = useCallback(
    () => changePayoutPage(Math.max(1, page - 1)),
    [changePayoutPage, page],
  );
  const nextPayoutPage = useCallback(() => changePayoutPage(page + 1), [changePayoutPage, page]);
  const nextPage = useCallback(() => {
    const cursor = search.data?.pageInfo?.nextCursor;
    if (!cursor || snapshotTime === undefined) {
      return;
    }
    logInteraction('page_change');
    setVirtualPage((current) => ({
      number: current.number + 1,
      cursor,
      asOfTime: snapshotTime,
    }));
    setSelectedTransaction(null);
  }, [logInteraction, search.data?.pageInfo?.nextCursor, snapshotTime]);
  const previousPage = useCallback(() => {
    const cursor = search.data?.pageInfo?.previousCursor;
    if (!cursor || snapshotTime === undefined) {
      return;
    }
    logInteraction('page_change');
    setVirtualPage((current) => ({
      number: Math.max(1, current.number - 1),
      cursor,
      previous: true,
      asOfTime: snapshotTime,
    }));
    setSelectedTransaction(null);
  }, [logInteraction, search.data?.pageInfo?.previousCursor, snapshotTime]);
  const changePageSize = useCallback(
    (nextPageSize: number) => {
      setPageSize(nextPageSize);
      setVirtualPage(InitialVirtualPage);
      setSessionEpoch((current) => current + 1);
      setSelectedTransaction(null);
    },
    [setPageSize],
  );
  const resetVirtualSession = useCallback(() => {
    setVirtualPage(InitialVirtualPage);
    setSessionEpoch((current) => current + 1);
    setSelectedTransaction(null);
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
              : source.kind === 'platform'
                ? 'roblox'
                : 'all',
        sourceIds:
          source.id &&
          (source.kind === 'user' || source.kind === 'group' || source.kind === 'experience')
            ? [source.id]
            : [],
      });
      setSelectedTransaction(null);
    },
    [changeFilters, setDateRange],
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
          { id: payoutWalletDisplayId ?? walletTransactionId },
        ),
        onRemove: () => {
          logInteraction('filter_apply');
          onClearWalletTransactionId?.();
        },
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
          (option.field === 'virtualTransactionTypes' &&
            filters.virtualTransactionTypes.includes(option.value)) ||
          (option.field === 'flag' && filters[option.value]),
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
        onRemove: () =>
          changeFilters({ ...filters, virtualTransactionTypes: [], virtualRefunds: false }),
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
    logInteraction,
    onClearWalletTransactionId,
    payoutWalletDisplayId,
    tPendingTranslation,
    walletTransactionId,
  ]);
  const pageIsLoading = isWalletPayoutView
    ? payoutSearch.isLoading ||
      (payoutSearch.isFetchingNextPage && payoutSearch.data?.pages[page - 1] === undefined)
    : search.isLoading;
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
          schemaVersion: TransactionExportSchemaVersion,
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
            resetVirtualSession();
          }}
          onDateRangeChange={(next) => {
            setDateRange(next);
            resetVirtualSession();
            logInteraction('filter_apply');
          }}
          onOpenFilters={() => setFiltersOpen(true)}
          onDownload={download}
          isDownloadDisabled={!enabled || matchesNothing}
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
      {!isWalletPayoutView && !totals.isError && !hasActiveTransactionFilters(filters) && (
        <>
          {totals.data === undefined && (search.isLoading || totals.isLoading) && (
            <VirtualSummaryCards isLoading />
          )}
          {totals.data && (transactions.length > 0 || search.isLoading) && (
            <VirtualSummaryCards totals={totals.data} />
          )}
        </>
      )}
      {pageIsError ? (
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
      ) : !pageIsLoading && transactions.length === 0 && page === 1 && !hasNextPage ? (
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
          hasPreviousPage={hasPreviousPage}
          hasNextPage={hasNextPage}
          totalCount={isWalletPayoutView ? undefined : totals.data?.transactionCount}
          isLoading={pageIsLoading}
          onPreviousPage={isWalletPayoutView ? previousPayoutPage : previousPage}
          onNextPage={isWalletPayoutView ? nextPayoutPage : nextPage}
          onPageSizeChange={changePageSize}
          onTransactionClick={setSelectedTransaction}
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
        recentTransactions={recentTransactions}
        recentLoading={recentSearch.isLoading}
        recentSource={selectedTransaction?.source}
        loading={detail.isLoading}
        error={detail.isError}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedTransaction(null);
          }
        }}
        onRetry={() => settleQuery(detail.refetch())}
        onViewAll={viewAllRecent}
        onViewWalletTransaction={hasWalletTransactions ? onViewWalletTransaction : undefined}
      />
    </div>
  );
};

const VirtualTransactionsTab: FC<VirtualTransactionsTabProps> = ({
  active,
  walletTransactionId,
  onClearWalletTransactionId,
  onViewWalletTransaction,
}) => {
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();
  const holderType = currentGroup ? HolderType.Group : HolderType.User;
  const holderId = String(currentGroup?.id ?? user?.id ?? '');
  const holderKey = `${holderType}:${holderId}`;
  const hydrateFromUrl = useIsFirstHolder(holderKey, holderId.length > 0);
  const workspaceKey = `${holderKey}:${walletTransactionId ?? ''}`;
  return (
    <VirtualTransactionsWorkspace
      key={workspaceKey}
      active={active}
      holderType={holderType}
      holderId={holderId}
      hydrateFromUrl={hydrateFromUrl}
      walletTransactionId={walletTransactionId}
      onClearWalletTransactionId={onClearWalletTransactionId}
      onViewWalletTransaction={onViewWalletTransaction}
    />
  );
};

export default VirtualTransactionsTab;
