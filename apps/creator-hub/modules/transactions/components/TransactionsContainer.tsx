import type { ParsedUrlQuery } from 'node:querystring';
import type { FunctionComponent } from 'react';
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { ErrorBoundary } from '@sentry/nextjs';
import { HubMeta, buildTitle } from '@rbx/creator-hub-history';
import {
  Divider as FoundationDivider,
  Icon,
  Tabs as FoundationTabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Divider, Grid, Tab, Tabs } from '@rbx/ui';
import { useWalletTelemetry } from '@modules/creator-wallets/hooks/useWalletTelemetry';
import {
  logWalletTransactionsTabViewed,
  type WalletTransactionsTab as WalletTelemetryTab,
  type WalletTransactionsTabSource,
} from '@modules/creator-wallets/utils/walletTelemetry';
import FiatServiceProvider from '@modules/marketplaceFiatService/MarketplaceFiatServiceProvider';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { www } from '@modules/miscellaneous/urls';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { InitialTransactionFilterQueryContext } from '@modules/transactions-v2/hooks/useTransactionFiltersUrlState';
import {
  hasTransactionFilterQuery,
  transactionFilterQueryKey,
  withoutTransactionFilterQuery,
} from '@modules/transactions-v2/utils/transactionFilterUrl';
import { StoreTableType } from '../creatorStore/constants/StoreTableType';
import type { TransactionTabType } from '../types';
import { TransactionTab } from '../types';
import useTransactionContainerStyles from './TransactionsContainer.styles';

// Defer loading each panel's code until its tab is first opened.
const WalletTransactionsTab = React.lazy(
  () => import('@modules/transactions-v2/components/wallet/WalletTransactionsTab'),
);

const VirtualTransactionsTab = React.lazy(
  () => import('@modules/transactions-v2/components/virtual/VirtualTransactionsTab'),
);

const CreatorStoreTransactions = React.lazy(
  () => import('../creatorStore/components/CreatorStoreTransactions'),
);

const PaidAccessTransactions = React.lazy(
  () => import('../paidAccess/components/PaidAccessTransactions/PaidAccessTransactions'),
);

const RobloxSelectTransactions = React.lazy(
  () => import('../robloxSelectTransactions/components/RobloxSelectTransactions'),
);

const VirtualTransactions = React.lazy(
  () => import('../virtualTransactions/components/VirtualTransactions'),
);

const reloadPage = () => window.location.reload();

const TransactionPanel: FunctionComponent<React.PropsWithChildren> = ({ children }) => (
  <ErrorBoundary fallback={<LoadError onReload={reloadPage} />}>
    <Suspense fallback={<ProgressCircleLoader />}>{children}</Suspense>
  </ErrorBoundary>
);

type RetainedTab = TransactionTab.Wallet | TransactionTab.Robux;

const isRetainedTab = (tab: ParsedUrlQuery[string]): tab is RetainedTab =>
  tab === TransactionTab.Wallet || tab === TransactionTab.Robux;

interface PendingTabVisit {
  groupId: number | undefined;
  filterQuery?: ParsedUrlQuery;
}

interface RetainedPanelProps extends React.PropsWithChildren {
  tab: RetainedTab;
  filterQuery?: ParsedUrlQuery | null;
  onCommit: (tab: RetainedTab) => void;
}

const RetainedPanelContent: FunctionComponent<RetainedPanelProps> = ({
  tab,
  filterQuery,
  onCommit,
  children,
}) => {
  // This content commits only once the lazy panel has read its initial filter query.
  useEffect(() => onCommit(tab), [onCommit, tab]);
  return (
    <InitialTransactionFilterQueryContext.Provider value={filterQuery}>
      {children}
    </InitialTransactionFilterQueryContext.Provider>
  );
};

export interface TransactionsContainerProps {
  tabs: TransactionTabType[];
}

// String-enum values widen to `string[]` via annotation (no assertion), so an arbitrary string
// can be membership-tested without an unsafe cast or an enum-vs-string comparison.
const TRANSACTION_TAB_VALUES: string[] = Object.values(TransactionTab);

const isTransactionTab = (value: string): value is TransactionTab =>
  TRANSACTION_TAB_VALUES.includes(value);

const WalletTelemetryTabs: Partial<Record<TransactionTab, WalletTelemetryTab>> = {
  [TransactionTab.Wallet]: 'wallet',
  [TransactionTab.Robux]: 'robux',
};

const resolveActiveTab = (
  urlQueryTab: string | string[] | undefined,
  urlPaymentType: string | string[] | undefined,
  tabs: TransactionTabType[],
): TransactionTab => {
  const tabFromUrl =
    typeof urlQueryTab === 'string' &&
    isTransactionTab(urlQueryTab) &&
    urlQueryTab !== TransactionTab.External &&
    urlQueryTab !== TransactionTab.Legacy &&
    tabs.some((tab) => tab.key === urlQueryTab)
      ? urlQueryTab
      : null;
  const paymentTypeImpliedTab =
    typeof urlPaymentType === 'string' ? TransactionTab.CreatorStore : null;
  return tabFromUrl ?? paymentTypeImpliedTab ?? tabs[0]?.key ?? TransactionTab.CreatorStore;
};

const TransactionsContainer: FunctionComponent<
  React.PropsWithChildren<TransactionsContainerProps>
> = ({ tabs }) => {
  const currentGroup = useCurrentGroup();
  const { translate } = useTranslation();
  const { classes: styles, cx } = useTransactionContainerStyles();
  const router = useRouter();
  const groupId = currentGroup?.id;
  const {
    query: {
      tab: urlQueryTab,
      paymentType: urlPaymentType,
      walletTransactionId: urlWalletTransactionId,
    },
  } = router;

  // The `tab` query param carries a TransactionTab *value* (e.g. 'store'), so match it against
  // the enum values. It must also be one of the currently-available `tabs`: a gated tab (e.g.
  // `virtual` when its flag is off) is absent from `tabs`, so `?tab=virtual` must not select it.
  const [activeTab, setActiveTab] = useState<TransactionTab>(() =>
    resolveActiveTab(urlQueryTab, urlPaymentType, tabs),
  );
  // The selected tab can disappear without a URL change, e.g. Wallet after switching to a group.
  const [firstTab] = tabs;
  if (firstTab && !tabs.some((tab) => tab.key === activeTab)) {
    const resolvedTab = resolveActiveTab(urlQueryTab, urlPaymentType, tabs);
    setActiveTab(tabs.some((tab) => tab.key === resolvedTab) ? resolvedTab : firstTab.key);
  }
  // Undefined means unopened, a visit holds filters while the chunk loads, and null means opened.
  const [tabVisits, setTabVisits] = useState<Partial<Record<RetainedTab, PendingTabVisit | null>>>(
    {},
  );
  if (isRetainedTab(activeTab) && tabVisits[activeTab] === undefined) {
    const filterQuery =
      urlQueryTab === activeTab && hasTransactionFilterQuery(router.query)
        ? { ...router.query }
        : undefined;
    setTabVisits({ ...tabVisits, [activeTab]: { groupId, filterQuery } });
  } else if (isRetainedTab(urlQueryTab) && urlQueryTab !== activeTab) {
    const visit = tabVisits[urlQueryTab];
    // Hold the outgoing filters until the pending panel can read them on its first mount.
    if (
      visit &&
      visit.groupId === groupId &&
      hasTransactionFilterQuery(router.query) &&
      (!visit.filterQuery ||
        transactionFilterQueryKey(visit.filterQuery) !== transactionFilterQueryKey(router.query))
    ) {
      setTabVisits({ ...tabVisits, [urlQueryTab]: { ...visit, filterQuery: { ...router.query } } });
    }
  }
  const onPanelCommit = useCallback((tab: RetainedTab) => {
    setTabVisits((visits) => (visits[tab] === null ? visits : { ...visits, [tab]: null }));
  }, []);
  const walletVisit = tabVisits[TransactionTab.Wallet];
  const robuxVisit = tabVisits[TransactionTab.Robux];
  const hasWalletTab = tabs.some((tab) => tab.key === TransactionTab.Wallet);
  const hasRobuxTab = tabs.some((tab) => tab.key === TransactionTab.Robux);
  const hasExternalTab = tabs.some((tab) => tab.key === TransactionTab.External);
  const hasCreatorStoreTab = tabs.some((tab) => tab.key === TransactionTab.CreatorStore);
  const hasPaidAccessTab = tabs.some((tab) => tab.key === TransactionTab.PaidAccess);
  const hasVirtualTab = tabs.some((tab) => tab.key === TransactionTab.Virtual);
  const hasAudienceReachTab = tabs.some((tab) => tab.key === TransactionTab.AudienceReach);
  const hasLegacyTab = tabs.some((tab) => tab.key === TransactionTab.Legacy);
  const [walletTransactionId, setWalletTransactionId] = useState<string | null>(() =>
    hasWalletTab && activeTab === TransactionTab.Robux && typeof urlWalletTransactionId === 'string'
      ? urlWalletTransactionId
      : null,
  );
  const previousUrlRef = useRef({
    tab: urlQueryTab,
    paymentType: urlPaymentType,
    walletTransactionId: urlWalletTransactionId,
  });
  const ownUrlWriteRef = useRef<typeof previousUrlRef.current | null>(null);
  const [walletTransactionIds, setWalletTransactionIds] = useState<string[]>();
  const [selectionGroupId, setSelectionGroupId] = useState(groupId);
  const isCurrentWorkspaceSelection = selectionGroupId === groupId;
  const activeWalletTransactionId = isCurrentWorkspaceSelection ? walletTransactionId : null;
  const activeWalletTransactionIds = isCurrentWorkspaceSelection ? walletTransactionIds : undefined;

  // Single owner of the `tab` and `paymentType` query params. Reflects the active tab in the URL
  // so the page is shareable and refresh-stable (e.g. Virtual-as-default lands with `?tab=virtual`),
  // defaults `paymentType` on Creator Store, and drops it — a Creator Store-only param — on any
  // other tab. Legacy is an external redirect, not a landable tab, so `?tab=Redirect` is never
  // written (it would restore a blank page on refresh). Spreads the existing query so `groupId` and other params survive. Gated on
  // `router.isReady` so we never clobber a real param before the query hydrates.
  useEffect(() => {
    if (!router.isReady) {
      return;
    }
    const urlChanged =
      previousUrlRef.current.tab !== urlQueryTab ||
      previousUrlRef.current.paymentType !== urlPaymentType ||
      previousUrlRef.current.walletTransactionId !== urlWalletTransactionId;
    previousUrlRef.current = {
      tab: urlQueryTab,
      paymentType: urlPaymentType,
      walletTransactionId: urlWalletTransactionId,
    };
    // Our own replace landing must not reset the cross-tab selection it was written for.
    const isOwnUrlWrite =
      ownUrlWriteRef.current !== null &&
      ownUrlWriteRef.current.tab === urlQueryTab &&
      ownUrlWriteRef.current.paymentType === urlPaymentType &&
      ownUrlWriteRef.current.walletTransactionId === urlWalletTransactionId;
    if (urlChanged) {
      ownUrlWriteRef.current = null;
    }
    if (urlChanged && !isOwnUrlWrite) {
      const nextTab = resolveActiveTab(urlQueryTab, urlPaymentType, tabs);
      setActiveTab((current) => (current === nextTab ? current : nextTab));
      setWalletTransactionId(
        hasWalletTab &&
          nextTab === TransactionTab.Robux &&
          typeof urlWalletTransactionId === 'string'
          ? urlWalletTransactionId
          : null,
      );
      setWalletTransactionIds(undefined);
      setSelectionGroupId(groupId);
      return;
    }
    let nextQuery = { ...router.query };
    if (activeTab !== TransactionTab.CreatorStore) {
      delete nextQuery.paymentType;
    } else if (typeof nextQuery.paymentType !== 'string') {
      // set the default payment type for the Creator Store tab
      nextQuery.paymentType = StoreTableType.OutgoingPayments;
    }
    if (activeTab === TransactionTab.Robux && hasRobuxTab && activeWalletTransactionId) {
      nextQuery.walletTransactionId = activeWalletTransactionId;
    } else {
      delete nextQuery.walletTransactionId;
    }
    if (activeTab !== TransactionTab.External && activeTab !== TransactionTab.Legacy) {
      nextQuery.tab = activeTab;
    }
    // Filter params belong to the tab in the URL; the new tab writes its own once `tab` lands.
    if (nextQuery.tab !== router.query.tab) {
      nextQuery = withoutTransactionFilterQuery(nextQuery);
    }
    if (
      nextQuery.tab === router.query.tab &&
      nextQuery.paymentType === router.query.paymentType &&
      nextQuery.walletTransactionId === router.query.walletTransactionId
    ) {
      return;
    }
    ownUrlWriteRef.current = {
      tab: nextQuery.tab,
      paymentType: nextQuery.paymentType,
      walletTransactionId: nextQuery.walletTransactionId,
    };
    void router.replace({ pathname: router.pathname, query: nextQuery }, undefined, {
      shallow: true,
    });
  }, [
    activeTab,
    activeWalletTransactionId,
    groupId,
    hasRobuxTab,
    hasWalletTab,
    router,
    tabs,
    urlPaymentType,
    urlQueryTab,
    urlWalletTransactionId,
  ]);

  const track = useWalletTelemetry();
  const loggedTabRef = useRef<TransactionTab | null>(null);
  const pendingTabSourceRef = useRef<WalletTransactionsTabSource | null>(null);
  // Each change of tab is reported once; the URL sync above re-runs without changing the tab.
  // A change the creator didn't make, such as the fallback when a tab disappears, isn't reported.
  useEffect(() => {
    if (!router.isReady || loggedTabRef.current === activeTab) {
      return;
    }
    const isFirstView = loggedTabRef.current === null;
    loggedTabRef.current = activeTab;
    let source = pendingTabSourceRef.current;
    if (source === null && isFirstView) {
      source = typeof urlQueryTab === 'string' ? 'deep_link' : 'initial';
    } else if (source === null && urlQueryTab === activeTab) {
      source = 'deep_link';
    }
    pendingTabSourceRef.current = null;
    const walletTab = WalletTelemetryTabs[activeTab];
    if (walletTab && source !== null) {
      track(logWalletTransactionsTabViewed, { tab: walletTab, source });
    }
  }, [activeTab, router.isReady, track, urlQueryTab]);

  const onChangeTab = useCallback(
    (newTab: string) => {
      if (!isTransactionTab(newTab) || !tabs.some((tab) => tab.key === newTab)) {
        return;
      }
      // External links only open a new window; they never become the selected tab.
      if (newTab === TransactionTab.External) {
        window.open(www.getLegacyTransactionsUrl(), '_blank', 'noopener,noreferrer');
        return;
      }
      if (newTab === TransactionTab.Legacy) {
        const legacyUrl = groupId
          ? www.getLegacyGroupTransactionsUrl(groupId)
          : www.getLegacyTransactionsUrl();
        window.open(legacyUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      pendingTabSourceRef.current = 'tab_click';
      setWalletTransactionId(null);
      setWalletTransactionIds(undefined);
      setSelectionGroupId(groupId);
      setActiveTab(newTab);
      // The URL sync (paymentType drop + tab reflect) is handled by the effect above, keyed on
      // activeTab, so it stays a single owner of those params.
    },
    [groupId, tabs],
  );

  const onRelatedRobuxClick = useCallback(
    (relatedWalletTransactionId: string) => {
      pendingTabSourceRef.current = 'deep_link';
      setWalletTransactionIds(undefined);
      setWalletTransactionId(relatedWalletTransactionId);
      setSelectionGroupId(groupId);
      setActiveTab(TransactionTab.Robux);
    },
    [groupId],
  );

  const onViewWalletTransaction = useCallback(
    (transactionId: string) => {
      pendingTabSourceRef.current = 'deep_link';
      setWalletTransactionId(null);
      setWalletTransactionIds([transactionId]);
      setSelectionGroupId(groupId);
      setActiveTab(TransactionTab.Wallet);
    },
    [groupId],
  );

  const onClearWalletTransactionId = useCallback(() => {
    setWalletTransactionId(null);
    setSelectionGroupId(groupId);
  }, [groupId]);

  const tabTriggers = useMemo(
    () =>
      tabs.map((tab) => {
        const isExternalAction =
          tab.key === TransactionTab.External || tab.key === TransactionTab.Legacy;
        return (
          <TabsTrigger key={tab.key} value={tab.key} className='padding-x-large'>
            <span className='flex items-center gap-small'>
              <span>{'label' in tab ? tab.label : translate(tab.translationKey)}</span>
              {isExternalAction && (
                <Icon
                  name='icon-regular-arrow-up-right-from-square'
                  size='Small'
                  aria-hidden='true'
                />
              )}
            </span>
          </TabsTrigger>
        );
      }),
    [tabs, translate],
  );
  const onChangeLegacyTab = useCallback(
    (_event: React.SyntheticEvent, newTab: TransactionTab) => onChangeTab(newTab),
    [onChangeTab],
  );
  const legacyTabs = useMemo(
    () => (
      <Tabs
        data-testid='transactionTabsTestId'
        onChange={onChangeLegacyTab}
        orientation='horizontal'
        value={activeTab}
        variant='scrollable'>
        {tabs.map((tab) => {
          return (
            <Tab
              label={
                <Grid
                  className={cx({ [styles.tabWithIcon]: !!tab.icon })}
                  container
                  spacing={1}
                  justifyContent='center'
                  alignItems='center'
                  wrap='nowrap'>
                  <Grid item>{'label' in tab ? tab.label : translate(tab.translationKey)}</Grid>
                  {!!tab.icon && <Grid item>{tab.icon}</Grid>}
                </Grid>
              }
              key={tab.key}
              value={tab.key}
            />
          );
        })}
      </Tabs>
    ),
    [activeTab, cx, onChangeLegacyTab, styles.tabWithIcon, tabs, translate],
  );
  const legacyContent = useMemo(() => {
    switch (activeTab) {
      case TransactionTab.CreatorStore:
        return (
          <FiatServiceProvider>
            <CreatorStoreTransactions />
          </FiatServiceProvider>
        );
      case TransactionTab.PaidAccess:
        return <PaidAccessTransactions groupId={groupId} />;
      case TransactionTab.Virtual:
        return <VirtualTransactions />;
      case TransactionTab.AudienceReach:
        return <RobloxSelectTransactions />;
      case TransactionTab.Legacy:
      case TransactionTab.External:
      case TransactionTab.Wallet:
      case TransactionTab.Robux:
        return null;
    }
    return null;
  }, [activeTab, groupId]);

  const metadata = (
    <HubMeta title={buildTitle(translate('Heading.Finances'), translate('Heading.Transactions'))} />
  );
  if (!hasWalletTab && !hasRobuxTab) {
    return (
      <>
        {metadata}
        <Grid container alignItems='flex-start' direction='column' spacing={6}>
          {tabs.length > 1 && (
            <Grid item className={styles.tabContainer}>
              {legacyTabs}
              <Divider />
            </Grid>
          )}
          <Grid item className={styles.tabContainer}>
            <TransactionPanel key={activeTab}>{legacyContent}</TransactionPanel>
          </Grid>
        </Grid>
      </>
    );
  }

  return (
    <>
      {metadata}
      {/* Manual activation: focusing an external-link tab must not open another window. */}
      <FoundationTabs
        value={activeTab}
        onValueChange={onChangeTab}
        activationMode='manual'
        fitBehavior='Fit'
        size='Medium'
        variant='Inlined'
        className='width-full'>
        {tabs.length > 1 && (
          <>
            <TabsList data-testid='transactionTabsTestId'>{tabTriggers}</TabsList>
            <FoundationDivider />
          </>
        )}
        {hasWalletTab && (
          <TabsContent
            value={TransactionTab.Wallet}
            forceMount
            style={{ display: activeTab === TransactionTab.Wallet ? undefined : 'none' }}>
            {walletVisit !== undefined && (
              <TransactionPanel>
                <RetainedPanelContent
                  tab={TransactionTab.Wallet}
                  filterQuery={
                    walletVisit && walletVisit.groupId !== groupId ? null : walletVisit?.filterQuery
                  }
                  onCommit={onPanelCommit}>
                  <WalletTransactionsTab
                    active={activeTab === TransactionTab.Wallet}
                    initialTransactionIds={activeWalletTransactionIds}
                    onRelatedRobuxClick={onRelatedRobuxClick}
                  />
                </RetainedPanelContent>
              </TransactionPanel>
            )}
          </TabsContent>
        )}
        {hasRobuxTab && (
          <TabsContent
            value={TransactionTab.Robux}
            forceMount
            style={{ display: activeTab === TransactionTab.Robux ? undefined : 'none' }}>
            {robuxVisit !== undefined && (
              <TransactionPanel>
                <RetainedPanelContent
                  tab={TransactionTab.Robux}
                  filterQuery={
                    robuxVisit && robuxVisit.groupId !== groupId ? null : robuxVisit?.filterQuery
                  }
                  onCommit={onPanelCommit}>
                  <VirtualTransactionsTab
                    active={activeTab === TransactionTab.Robux}
                    walletTransactionId={activeWalletTransactionId}
                    onClearWalletTransactionId={onClearWalletTransactionId}
                    onViewWalletTransaction={hasWalletTab ? onViewWalletTransaction : undefined}
                  />
                </RetainedPanelContent>
              </TransactionPanel>
            )}
          </TabsContent>
        )}
        {hasVirtualTab && (
          <TabsContent value={TransactionTab.Virtual}>
            <TransactionPanel>
              <VirtualTransactions />
            </TransactionPanel>
          </TabsContent>
        )}
        {hasCreatorStoreTab && (
          <TabsContent value={TransactionTab.CreatorStore}>
            <TransactionPanel>
              <FiatServiceProvider>
                <CreatorStoreTransactions />
              </FiatServiceProvider>
            </TransactionPanel>
          </TabsContent>
        )}
        {hasPaidAccessTab && (
          <TabsContent value={TransactionTab.PaidAccess}>
            <TransactionPanel>
              <PaidAccessTransactions groupId={groupId} />
            </TransactionPanel>
          </TabsContent>
        )}
        {hasAudienceReachTab && (
          <TabsContent value={TransactionTab.AudienceReach}>
            <TransactionPanel>
              <RobloxSelectTransactions />
            </TransactionPanel>
          </TabsContent>
        )}
        {hasExternalTab && <TabsContent value={TransactionTab.External}>{null}</TabsContent>}
        {hasLegacyTab && <TabsContent value={TransactionTab.Legacy}>{null}</TabsContent>}
      </FoundationTabs>
    </>
  );
};

export default withTranslation(TransactionsContainer, [
  TranslationNamespace.Transactions,
  TranslationNamespace.Navigation,
  // Error: shared `Response.UnknownError` used by the export snackbars.
  TranslationNamespace.Error,
  // Creations: thumbnail status labels (`Label.Unavailable`/`InReview`/`Moderated`) rendered
  // by the shared useThumbnailImage inside the transaction tables.
  TranslationNamespace.Creations,
  // Controls + Analytics: the virtual date-range picker reuses shared `Action.*` (Controls) and
  // month-nav `Label.PreviousMonth`/`NextMonth` (Analytics) keys for the Foundation picker labels.
  TranslationNamespace.Controls,
  TranslationNamespace.Analytics,
  TranslationNamespace.Table,
  TranslationNamespace.Wallet,
]);
