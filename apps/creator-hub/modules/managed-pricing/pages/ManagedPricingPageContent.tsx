/* istanbul ignore file */
import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useMonetizationFlags } from '@modules/monetization-shared/flags/useMonetizationFlags';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import GenericTabbedPageLayout, {
  type TabConfig,
} from '@modules/monetization-shared/tabs/GenericTabbedPageLayout';
import { useUniversePermissions } from '@modules/react-query/organizations';
import ManagedPricingPromotionBanner from '../banners/ManagedPricingPromotionBanner';
import { useHasSeenManagedPricing } from '../common/useHasSeenManagedPricing';
import { isManagedPricingAvailable } from '../hooks/useIsManagedPricingAvailable';
import ManageItemsTabContainer from '../manage-items/containers/ManageItemsTabContainer';
import OnboardingLandingContent from '../onboarding/components/OnboardingLandingContent';
import OverviewTabContainer from '../overview/containers/OverviewTabContainer';
import PricingActivityTabContainer from '../pricing-activity/containers/PricingActivityTabContainer';
import { useGetGiftingTradingStatus } from '../queries/useGetGiftingTradingStatus';
import { useGetManagedPricingStatus } from '../queries/useGetManagedPricingStatus';
import { useGetManagedPricingSummary } from '../queries/useGetManagedPricingSummary';
import type { ManagedPricingTab } from '../types';

function ManagedPricingPageContent({ universeId }: { universeId: number }) {
  const router = useRouter();
  const { translate } = useTranslation();

  useHasSeenManagedPricing(universeId, { setOnMount: true });

  const {
    data: permissions,
    isLoading: isLoadingPermissions,
    isError: isErrorPermissions,
  } = useUniversePermissions(universeId);

  const {
    data: managedPricingStatus,
    isLoading: isLoadingManagedPricingStatus,
    isError: isErrorManagedPricingStatus,
  } = useGetManagedPricingStatus(universeId);

  const { data: giftingTradingStatus, isLoading: isLoadingGiftingTradingStatus } =
    useGetGiftingTradingStatus(universeId, {
      select: (data) => data.giftingTradingStatus,
    });

  const { isExperimentEligibilityEnabled, ready: isExperimentEligibilityFlagReady } =
    useMonetizationFlags('isExperimentEligibilityEnabled');

  const { data: managedPricingSummary, isLoading: isLoadingManagedPricingSummary } =
    useGetManagedPricingSummary(universeId);

  const isLoading =
    isLoadingManagedPricingStatus ||
    isLoadingPermissions ||
    isLoadingGiftingTradingStatus ||
    isLoadingManagedPricingSummary ||
    !isExperimentEligibilityFlagReady;
  if (isLoading) {
    return <ProgressCircleLoader />;
  }

  const isError = isErrorManagedPricingStatus || isErrorPermissions;
  if (isError) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={router.reload}
      />
    );
  }

  const hasPermission =
    permissions?.monetizeExperience === true || permissions?.viewAnalytics === true;
  if (permissions !== undefined && !hasPermission) {
    return <AccessDeniedPage />;
  }

  if (!isManagedPricingAvailable(managedPricingStatus?.status)) {
    return <PageNotFound />;
  }

  if (managedPricingStatus?.status === 'Pending') {
    return (
      <OnboardingLandingContent
        universeId={universeId}
        className='margin-bottom-large medium:margin-top-medium'
      />
    );
  }

  const hasRegionalPricingSource = managedPricingStatus?.sources?.includes('RegionalPricing');

  // Only show product transaction volumes when the eligibility pipeline has volume data for this universe.
  const showTransactionVolume =
    isExperimentEligibilityEnabled === true &&
    managedPricingSummary?.experimentEligibility.universeTransactionVolumeLast30Days != null;

  const tabs: TabConfig<ManagedPricingTab>[] = [
    {
      key: 'overview' satisfies ManagedPricingTab,
      label: translate('Heading.Overview'),
      content: (
        <OverviewTabContainer
          universeId={universeId}
          giftingTradingStatus={giftingTradingStatus}
          isExperimentEligibilityEnabled={isExperimentEligibilityEnabled === true}
          managedPricingSummary={managedPricingSummary}
        />
      ),
    },
    {
      key: 'pricing-activity' satisfies ManagedPricingTab,
      label: translate('Heading.PricingActivity'),
      content: <PricingActivityTabContainer universeId={universeId} />,
    },
    {
      key: 'manage-items' satisfies ManagedPricingTab,
      label: translate('Heading.ManageItems'),
      content: (
        <ManageItemsTabContainer
          universeId={universeId}
          giftingTradingStatus={giftingTradingStatus}
          showTransactionVolume={showTransactionVolume}
          transactionVolumesLastUpdated={
            managedPricingSummary?.experimentEligibility.lastUpdated ?? undefined
          }
        />
      ),
    },
  ];

  return (
    <div className='flex flex-col gap-xxlarge margin-bottom-large'>
      <ManagedPricingPromotionBanner
        universeId={universeId}
        page='managed-pricing/overview'
        fromRegionalPricing={hasRegionalPricingSource}
      />

      <GenericTabbedPageLayout tabs={tabs} defaultTab='overview' />
    </div>
  );
}

export default withTranslation(ManagedPricingPageContent, [
  TranslationNamespace.Error,
  TranslationNamespace.Creations,
  TranslationNamespace.ManagedPricing,
]);
