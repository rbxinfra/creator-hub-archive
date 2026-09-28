import { useMemo } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { Translate } from '@rbx/intl';
import { LaunchIcon } from '@rbx/ui';
import {
  enableVirtualTransactionsTab,
  newTransactionsFlag,
} from '@generated/flags/creatorBusiness';
import Authenticated from '@modules/authentication/Authenticated';
import getFinanceLayout from '@modules/finance/getFinanceLayout';
import MarketplacePublishingRequirementsContextProvider from '@modules/marketplacePublishingRequirements/MarketplacePublishingRequirementsProvider';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import ToolboxServiceApiRoot from '@modules/toolboxService/ToolboxServiceApiProvider';
import TransactionsContainer from '@modules/transactions/components/TransactionsContainer';
import useSyncCreatorContextFromQuery from '@modules/transactions/hooks/useSyncCreatorContextFromQuery';
import type { TransactionTabType } from '@modules/transactions/types';
import { TransactionTab } from '@modules/transactions/types';

const Transactions: NextLayoutPage = () => {
  const { ready: isVirtualFlagReady, value: isVirtualTabEnabled } = useFlag(
    enableVirtualTransactionsTab,
  );
  const { ready: isNewTransactionsFlagReady, value: areNewTransactionsEnabled } =
    useFlag(newTransactionsFlag);
  // Honor a `?groupId=<id>` or `?userId=<id>` deep link (e.g. redirected from roblox.com) by
  // switching the active creator context before the transactions load.
  const { isResolving: isResolvingCreatorContext } = useSyncCreatorContextFromQuery();

  const transactionTabs = useMemo<TransactionTabType[]>(() => {
    const tabs: TransactionTabType[] = [
      {
        key: TransactionTab.CreatorStore,
        translationKey: 'Label.CreatorStore',
      },
      {
        key: TransactionTab.PaidAccess,
        translationKey: 'Label.PaidAccess',
      },
      {
        key: TransactionTab.AudienceReach,
        translationKey: 'Heading.AudienceReach',
      },
      {
        key: TransactionTab.Legacy,
        translationKey: 'Heading.OtherTransactions',
        icon: <LaunchIcon fontSize='small' />,
      },
    ];
    if (areNewTransactionsEnabled) {
      tabs.unshift(
        {
          key: TransactionTab.Wallet,
          translationKey: 'Label.Wallet',
        },
        {
          key: TransactionTab.Robux,
          translationKey: 'Label.Robux',
        },
      );
    } else if (isVirtualTabEnabled) {
      // Preserve the legacy Virtual presentation unless the new Robux view supersedes it.
      tabs.unshift({
        key: TransactionTab.Virtual,
        translationKey: 'Label.Virtual',
      });
    }
    return tabs;
  }, [areNewTransactionsEnabled, isVirtualTabEnabled]);

  const flagsReady = isVirtualFlagReady && isNewTransactionsFlagReady;

  return (
    <Authenticated>
      <MarketplacePublishingRequirementsContextProvider>
        <ToolboxServiceApiRoot>
          {/* Wait for the flag so the tab list (and thus the default tab) is settled before mount,
              and for any `?groupId`/`?userId` deep link to resolve so we never query the wrong
              creator. */}
          {flagsReady && !isResolvingCreatorContext ? (
            <TransactionsContainer tabs={transactionTabs} />
          ) : (
            <ProgressCircleLoader />
          )}
        </ToolboxServiceApiRoot>
      </MarketplacePublishingRequirementsContextProvider>
    </Authenticated>
  );
};

Transactions.getPageLayout = (page) =>
  getFinanceLayout(page, {
    title: (
      <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.Transactions' />
    ),
  });
Transactions.loggerConfig = { rosId: RosTeams.CreatorMarketplace };

export default Transactions;
