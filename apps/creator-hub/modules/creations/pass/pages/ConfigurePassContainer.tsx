import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useGetManagedPricingStatus } from '@modules/managed-pricing/queries/useGetManagedPricingStatus';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useMonetizationFlags } from '@modules/monetization-shared/flags/useMonetizationFlags';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import { usePersonalizedShop } from '@modules/shops/hooks/usePersonalizedShop';
import { useGetShopFeatureEligibility } from '@modules/shops/queries/useGetShopFeatureEligibility';
import { useGetShopFeaturesByUniverse } from '@modules/shops/queries/useGetShopFeaturesByUniverse';
import ConfigurePassForm from '../components/ConfigurePassForm/ConfigurePassForm';
import ConfigurePassSalesFormV2 from '../components/ConfigurePassSalesFormV2/ConfigurePassSalesFormV2';
import { useCurrentPass } from '../contexts/PassContext';

export enum EConfigurePassPageType {
  Sales,
  GeneralInfo,
}

type Props = {
  universeId: number;
  passId: number;
  pageType: EConfigurePassPageType;
};

const ConfigurePassContainer = ({ universeId, passId, pageType }: Props) => {
  const router = useRouter();
  const { translate } = useTranslation();

  const { data: permissions, isLoading: isLoadingPermissions } = useUniversePermissions(universeId);

  const { passDetails: pass, isPassLoading, isPassDetailsRefetching } = useCurrentPass();

  const { data: managedPricingOnboardingStatus, isLoading: isLoadingManagedPricingStatus } =
    useGetManagedPricingStatus(universeId, {
      select: (data) => data.status,
    });

  const { data: shop, isLoading: isLoadingShop } = usePersonalizedShop(universeId);

  const { data: isConfigureTrialsAvailable, isLoading: isLoadingShopFeatureEligibility } =
    useGetShopFeatureEligibility({
      select: (data) => data.isGamePassTrialsEnabled ?? false,
    });

  const { data: isGamePassSessionUnchecked = false, isLoading: isLoadingShopFeatures } =
    useGetShopFeaturesByUniverse(universeId, {
      select: (data) => data.isGamePassSessionUnchecked ?? false,
      enabled: pageType === EConfigurePassPageType.Sales,
    });

  const { isProductArchiveEnabled, ready: isArchiveFlagReady } =
    useMonetizationFlags('isProductArchiveEnabled');

  const isLoading =
    isLoadingPermissions ||
    isPassLoading ||
    isLoadingManagedPricingStatus ||
    isLoadingShop ||
    isLoadingShopFeatureEligibility ||
    isLoadingShopFeatures ||
    !isArchiveFlagReady;
  if (isLoading) {
    return <ProgressCircleLoader />;
  }

  if (!pass) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={router.reload}
      />
    );
  }

  if (permissions?.canMonetize === false) {
    return <AccessDeniedPage />;
  }

  const isInActivePriceOptimizationExperiment =
    pass.priceInformation?.enabledFeatures.includes('PriceOptimization') ?? false;

  if (pageType === EConfigurePassPageType.GeneralInfo) {
    return (
      <ConfigurePassForm
        universeId={universeId}
        passId={passId}
        name={pass.name}
        description={pass.description}
        imageAssetId={pass.iconAssetId}
        lastUpdated={pass.updatedTimestamp}
        isArchived={pass.isArchived ?? false}
        isArchiveEnabled={!!isProductArchiveEnabled}
        isInActivePriceOptimizationExperiment={isInActivePriceOptimizationExperiment}
        shopId={shop?.shopId}
      />
    );
  }

  return (
    <ConfigurePassSalesFormV2
      universeId={universeId}
      passId={passId}
      isForSale={pass.isForSale ?? false}
      isArchived={pass.isArchived ?? false}
      isArchiveEnabled={!!isProductArchiveEnabled}
      price={pass.priceInformation?.defaultPriceInRobux}
      // TODO: handle "default managed pricing enabled" scenario since it's no longer dependent on price information
      isManagedPricingEnabled={pass.isManagedPricingEnabled}
      isInActivePriceOptimizationExperiment={isInActivePriceOptimizationExperiment}
      managedPricingOnboardingStatus={managedPricingOnboardingStatus}
      isPending={isPassDetailsRefetching}
      shopId={shop?.shopId}
      isTrialEnabled={pass.isTrialEnabled}
      isConfigureTrialsAvailable={isConfigureTrialsAvailable}
      isGamePassSessionUnchecked={isGamePassSessionUnchecked}
    />
  );
};

export default withTranslation(ConfigurePassContainer, [
  TranslationNamespace.Creations,
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Passes,
  TranslationNamespace.Error,
  TranslationNamespace.RegionalPricing,
  TranslationNamespace.ManagedPricing,
  TranslationNamespace.ProductTrials,
]);
