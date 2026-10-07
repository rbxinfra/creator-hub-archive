import React, { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { Divider } from '@rbx/ui';
import {
  creatorWalletsAnalyticsPreview,
  isRevenueShareAgreementsEnabled,
  newCreatorWallets,
} from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useOnboardingState } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import {
  getOnboardingStatus,
  isWalletAccountOpen,
} from '@modules/creator-wallets/types/creatorWalletsApi';
import { useTaxDocumentationAccess } from '@modules/devex/global/taxes/hooks/useTaxDocumentationAccess';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import LeftNavigationMenuV2 from '@modules/navigation/leftNavigation/components/LeftNavigationMenuV2';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import getFinanceActiveKey from './getFinanceActiveKey';

const OnboardingStateStaleTimeMs = 5 * 60 * 1000;

const FinanceRail: React.FC = () => {
  const translation = useTranslation();
  const { translate, translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { value: revShareAgreementsEnabled } = useFlag(isRevenueShareAgreementsEnabled);
  const { ready: creatorWalletsReady, value: creatorWalletsEnabled } = useFlag(newCreatorWallets);
  const { ready: analyticsPreviewReady, value: analyticsPreviewEnabled } = useFlag(
    creatorWalletsAnalyticsPreview,
  );
  const { canAccessTaxDocumentation } = useTaxDocumentationAccess();
  const group = useCurrentGroup();
  const pathname = usePathname();
  const hasGroup = Boolean(group);
  const showCreatorWallets = creatorWalletsReady && creatorWalletsEnabled;
  const showAnalytics = showCreatorWallets && analyticsPreviewReady && analyticsPreviewEnabled;
  const walletTarget = useMemo(() => (group ? { groupId: String(group.id) } : undefined), [group]);
  const onboardingState = useOnboardingState(walletTarget, {
    enabled: showCreatorWallets,
    notifyOnChangeProps: ['data', 'isError', 'isLoading'],
    staleTime: OnboardingStateStaleTimeMs,
  });
  const onboardingStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  // Keep the onboarding route reachable while status is loading or unavailable; hide it only when
  // the API has positively confirmed that this workspace already has a Wallet account.
  const showWalletOnboarding =
    showCreatorWallets &&
    (onboardingState.isLoading ||
      onboardingState.isError ||
      !isWalletAccountOpen(onboardingStatus));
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
  const analyticsLabel = translateWithNamespace(TranslationNamespace.Wallet, 'Heading.Analytics');
  const activeKey = useMemo(() => getFinanceActiveKey(pathname), [pathname]);

  const [topItems, bottomItems] = useMemo(() => {
    const topMenuItems = [];
    const bottomMenuItems = [];
    const baseUrl = '/dashboard';
    if (showCreatorWallets) {
      topMenuItems.push({
        key: 'overview',
        href: `${baseUrl}/finance/overview`,
        label: overviewLabel,
      });
      if (showAnalytics) {
        topMenuItems.push({
          key: 'analytics',
          href: `${baseUrl}/finance/analytics`,
          label: analyticsLabel,
        });
      }
    }
    topMenuItems.push({
      key: 'devex',
      href: `${baseUrl}/devex`,
      label: translate('Label.DevEx'),
    });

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
    if (canAccessTaxDocumentation) {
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
    if (showWalletOnboarding) {
      bottomMenuItems.push({
        key: 'roblox-cash',
        href: `${baseUrl}/roblox-cash`,
        label: walletLabel,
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
    hasGroup,
    overviewLabel,
    revShareAgreementsEnabled,
    showAnalytics,
    showCreatorWallets,
    showWalletOnboarding,
    taxesLabel,
    tPendingTranslation,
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
