import { useMemo } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { Translate, useTranslation } from '@rbx/intl';
import { LaunchIcon } from '@rbx/ui';
import {
  enableVirtualTransactionsTab,
  newTransactionsFlag,
} from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import Authenticated from '@modules/authentication/Authenticated';
import getFinanceLayout from '@modules/finance/getFinanceLayout';
import MarketplacePublishingRequirementsContextProvider from '@modules/marketplacePublishingRequirements/MarketplacePublishingRequirementsProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import ToolboxServiceApiProvider from '@modules/toolboxService/ToolboxServiceApiProvider';
import TransactionsContainer from '@modules/transactions/components/TransactionsContainer';
import useSyncCreatorContextFromQuery from '@modules/transactions/hooks/useSyncCreatorContextFromQuery';
import type { TransactionTabType } from '@modules/transactions/types';
import { TransactionTab } from '@modules/transactions/types';

const Transactions: NextLayoutPage = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { ready: isVirtualFlagReady, value: isVirtualTabEnabled } = useFlag(
    enableVirtualTransactionsTab,
  );
  const { ready: isNewTransactionsFlagReady, value: areNewTransactionsEnabled } =
    useFlag(newTransactionsFlag);
  // Honor a `?groupId=<id>` or `?userId=<id>` deep link (e.g. redirected from roblox.com) by
  // switching the active creator context before the transactions load.
  const { isResolving: isResolvingCreatorContext } = useSyncCreatorContextFromQuery();
  const walletLabel = tPendingTranslation(
    'Wallet',
    'Transactions page tab for wallet activity',
    translationKey('Label.Wallet', TranslationNamespace.Wallet),
  );
  const robuxLabel = tPendingTranslation(
    'Robux',
    'Transactions page tab for Robux activity',
    translationKey('Label.Robux', TranslationNamespace.Wallet),
  );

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
          label: walletLabel,
        },
        {
          key: TransactionTab.Robux,
          label: robuxLabel,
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
  }, [areNewTransactionsEnabled, isVirtualTabEnabled, robuxLabel, walletLabel]);

  const flagsReady = isVirtualFlagReady && isNewTransactionsFlagReady;

  return (
    <Authenticated>
      <MarketplacePublishingRequirementsContextProvider>
        <ToolboxServiceApiProvider>
          {/* Wait for the flag so the tab list (and thus the default tab) is settled before mount,
              and for any `?groupId`/`?userId` deep link to resolve so we never query the wrong
              creator. */}
          {flagsReady && !isResolvingCreatorContext ? (
            <TransactionsContainer tabs={transactionTabs} />
          ) : (
            <ProgressCircleLoader />
          )}
        </ToolboxServiceApiProvider>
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
