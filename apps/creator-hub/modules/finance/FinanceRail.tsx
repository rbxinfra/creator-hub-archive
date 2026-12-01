import React, { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { Divider } from '@rbx/ui';
import {
  isRevenueShareAgreementsEnabled,
  newCreatorWallets,
} from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { RobloxWalletRoute } from '@modules/creator-wallets/consts/robloxWalletRoutes';
import { useOpenInSystemBrowser } from '@modules/creator-wallets/hooks/useOpenInSystemBrowser';
import { useWalletTelemetry } from '@modules/creator-wallets/hooks/useWalletTelemetry';
import { logWalletNavClick } from '@modules/creator-wallets/utils/walletTelemetry';
import { useTaxDocumentationAccess } from '@modules/devex/global/taxes/hooks/useTaxDocumentationAccess';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import LeftNavigationMenuV2 from '@modules/navigation/leftNavigation/components/LeftNavigationMenuV2';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import getFinanceActiveKey from './getFinanceActiveKey';
import useWalletAccountAccess from './hooks/useWalletAccountAccess';

const FinanceRail: React.FC = () => {
  const translation = useTranslation();
  const { translate, translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { value: revShareAgreementsEnabled } = useFlag(isRevenueShareAgreementsEnabled);
  const { ready: creatorWalletsReady, value: creatorWalletsEnabled } = useFlag(newCreatorWallets);
  const { currentGroup: group, isFetched: isGroupsFetched } = useGroups();
  const pathname = usePathname();
  const hasGroup = Boolean(group);
  const { canAccessTaxDocumentation } = useTaxDocumentationAccess({
    enabled: isGroupsFetched && !hasGroup,
  });
  const showCreatorWallets = creatorWalletsReady && creatorWalletsEnabled;
  const { hasWalletAccount, canViewOverview } = useWalletAccountAccess({
    enabled: showCreatorWallets && !hasGroup,
  });
  const trackWalletEvent = useWalletTelemetry();
  const { isInRobloxApp, openInSystemBrowser } = useOpenInSystemBrowser();
  const taxesLabel = tPendingTranslation(
    'Taxes',
    'Page title / navigation label for the DevEx taxes page.',
    translationKey('Heading.Taxes', TranslationNamespace.TaxDocumentation),
  );
  const overviewLabel = translateWithNamespace(TranslationNamespace.Navigation, 'Heading.Overview');
  const walletLabel = translateWithNamespace(
    TranslationNamespace.Navigation,
    'Heading.RobloxWallet',
  );
  const analyticsLabel = translateWithNamespace(
    TranslationNamespace.Navigation,
    'Heading.Analytics',
  );
  const activeKey = useMemo(() => getFinanceActiveKey(pathname), [pathname]);

  const [topItems, bottomItems] = useMemo(() => {
    const topMenuItems = [];
    const bottomMenuItems = [];
    const baseUrl = '/dashboard';
    // Overview and Analytics describe the user's personal wallet, so they don't apply to a group.
    if (showCreatorWallets && !hasGroup && canViewOverview) {
      topMenuItems.push({
        key: 'overview',
        href: `${baseUrl}/finance/overview`,
        label: overviewLabel,
      });
      if (hasWalletAccount) {
        topMenuItems.push({
          key: 'analytics',
          href: `${baseUrl}/finance/analytics`,
          label: analyticsLabel,
        });
      }
    }
    if (isGroupsFetched && !hasGroup) {
      topMenuItems.push({
        key: 'devex',
        href: `${baseUrl}/devex`,
        label: translate('Label.DevEx'),
      });
    }

    if (hasGroup) {
      topMenuItems.push({
        key: 'payouts',
        href: `${baseUrl}/group/payouts`,
        label: translate('Heading.Payouts'),
      });
      // Single "Revenue Share" entry. The group's managed + group-as-recipient lists are Managed /
      // Recipient tabs inside that one page (RevShareView), so there's no separate recipient entry.
      if (revShareAgreementsEnabled) {
        topMenuItems.push({
          key: 'revenue-share-agreements',
          href: `${baseUrl}/group/revenue-share-agreements`,
          label: tPendingTranslation(
            'Revenue Share',
            'Finance nav entry for the revenue-share page.',
            translationKey('Label.RevenueShareNavigation', TranslationNamespace.Wallet),
          ),
        });
      }
    }
    // User view sees only the recipient page — a solo user is only ever a recipient. When viewing as a
    // group you are the group, so nothing user-specific appears here.
    if (revShareAgreementsEnabled && !hasGroup) {
      topMenuItems.push({
        key: 'revenue-share-agreements',
        href: `${baseUrl}/revenue-share-agreements`,
        label: tPendingTranslation(
          'Revenue Share',
          'Finance nav entry for the revenue-share page.',
          translationKey('Label.RevenueShareNavigation', TranslationNamespace.Wallet),
        ),
      });
    }
    topMenuItems.push({
      key: 'transactions',
      href: `${baseUrl}/transactions`,
      label: translate('Heading.Transactions'),
    });
    // Taxes is last in the top list; append only when access is known so we don't blank the rail.
    if (canAccessTaxDocumentation && !hasGroup) {
      topMenuItems.push({
        key: 'taxes',
        href: `${baseUrl}/devex/taxes`,
        label: taxesLabel,
      });
    }
    bottomMenuItems.push({
      key: 'billing',
      href: `${baseUrl}/billing`,
      label: translate('Heading.Billing'),
    });
    bottomMenuItems.push({
      key: 'payments',
      href: `${baseUrl}/payments`,
      label: translate('Heading.Payments'),
    });
    if (showCreatorWallets) {
      bottomMenuItems.push({
        key: 'roblox-wallet',
        href: RobloxWalletRoute,
        label: walletLabel,
        onClick: () => {
          trackWalletEvent(logWalletNavClick, { entryPoint: 'finance_rail', hasWalletAccount });
          // The link still opens the wallet route, which shows the open-in-browser notice in the app.
          if (isInRobloxApp) {
            openInSystemBrowser(RobloxWalletRoute, 'finance_rail').catch(() => undefined);
          }
        },
      });
    }
    bottomMenuItems.push({
      key: 'account-information',
      href: `${baseUrl}/account-information`,
      label: translate('Title.AccountInformation'),
    });

    return [topMenuItems, bottomMenuItems];
  }, [
    analyticsLabel,
    canAccessTaxDocumentation,
    canViewOverview,
    hasGroup,
    hasWalletAccount,
    isGroupsFetched,
    isInRobloxApp,
    openInSystemBrowser,
    overviewLabel,
    revShareAgreementsEnabled,
    showCreatorWallets,
    taxesLabel,
    tPendingTranslation,
    trackWalletEvent,
    translate,
    walletLabel,
  ]);

  return (
    <>
      <LeftNavigationMenuV2
        activeKey={activeKey}
        header={translate('Heading.Finances')}
        items={topItems}
      />
      <Divider sx={{ margin: '12px 0px' }} />
      <LeftNavigationMenuV2 activeKey={activeKey} items={bottomItems} />
    </>
  );
};

export default FinanceRail;
