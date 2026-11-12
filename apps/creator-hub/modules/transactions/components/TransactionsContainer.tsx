import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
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
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { www } from '@modules/miscellaneous/urls';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import VirtualTransactionsTab from '@modules/transactions-v2/components/virtual/VirtualTransactionsTab';
import WalletTransactionsTab from '@modules/transactions-v2/components/wallet/WalletTransactionsTab';
import { withoutTransactionFilterQuery } from '@modules/transactions-v2/utils/transactionFilterUrl';
import CreatorStoreTransactions from '../creatorStore/components/CreatorStoreTransactions';
import { StoreTableType } from '../creatorStore/constants/StoreTableType';
import PaidAccessTransactions from '../paidAccess/components/PaidAccessTransactions/PaidAccessTransactions';
import RobloxSelectTransactions from '../robloxSelectTransactions/components/RobloxSelectTransactions';
import type { TransactionTabType } from '../types';
import { TransactionTab } from '../types';
import VirtualTransactions from '../virtualTransactions/components/VirtualTransactions';
import useTransactionContainerStyles from './TransactionsContainer.styles';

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
  const hasWalletTab = tabs.some((tab) => tab.key === TransactionTab.Wallet);
  const hasRobuxTab = tabs.some((tab) => tab.key === TransactionTab.Robux);
  const hasExternalTab = tabs.some((tab) => tab.key === TransactionTab.External);
  const hasCreatorStoreTab = tabs.some((tab) => tab.key === TransactionTab.CreatorStore);
  const hasPaidAccessTab = tabs.some((tab) => tab.key === TransactionTab.PaidAccess);
  const hasVirtualTab = tabs.some((tab) => tab.key === TransactionTab.Virtual);
  const hasAudienceReachTab = tabs.some((tab) => tab.key === TransactionTab.AudienceReach);
  const hasLegacyTab = tabs.some((tab) => tab.key === TransactionTab.Legacy);
  const groupId = currentGroup?.id;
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
            {legacyContent}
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
            <WalletTransactionsTab
              active={activeTab === TransactionTab.Wallet}
              initialTransactionIds={activeWalletTransactionIds}
              onRelatedRobuxClick={onRelatedRobuxClick}
            />
          </TabsContent>
        )}
        {hasRobuxTab && (
          <TabsContent
            value={TransactionTab.Robux}
            forceMount
            style={{ display: activeTab === TransactionTab.Robux ? undefined : 'none' }}>
            <VirtualTransactionsTab
              active={activeTab === TransactionTab.Robux}
              walletTransactionId={activeWalletTransactionId}
              onClearWalletTransactionId={onClearWalletTransactionId}
              onViewWalletTransaction={onViewWalletTransaction}
            />
          </TabsContent>
        )}
        {hasVirtualTab && (
          <TabsContent value={TransactionTab.Virtual}>
            <VirtualTransactions />
          </TabsContent>
        )}
        {hasCreatorStoreTab && (
          <TabsContent value={TransactionTab.CreatorStore}>
            <FiatServiceProvider>
              <CreatorStoreTransactions />
            </FiatServiceProvider>
          </TabsContent>
        )}
        {hasPaidAccessTab && (
          <TabsContent value={TransactionTab.PaidAccess}>
            <PaidAccessTransactions groupId={groupId} />
          </TabsContent>
        )}
        {hasAudienceReachTab && (
          <TabsContent value={TransactionTab.AudienceReach}>
            <RobloxSelectTransactions />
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
