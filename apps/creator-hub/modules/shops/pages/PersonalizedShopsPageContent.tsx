/* istanbul ignore file */
import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/router';
import { Badge } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { UniverseAnalyticsTabLayoutProviders } from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsTabLayout';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import GenericTabbedPageLayout, {
  type TabConfig,
} from '@modules/monetization-shared/tabs/GenericTabbedPageLayout';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import FreeTrialsPromotionBanner from '../banners/FreeTrialsPromotionBanner';
import PersonalizedShopPromotionBanner from '../banners/PersonalizedShopPromotionBanner';
import { useIsFreeTrialsPromotionBannerShown } from '../banners/useFreeTrialsPromotionBanner';
import { GLOBAL_ICON_ENTRY_POINT_NAME } from '../constants';
import FreeTrialsTabContainer from '../free-trials/containers/FreeTrialsTabContainer';
import { useHasSeenPersonalizedShops } from '../hooks/useHasSeenPersonalizedShops';
import { usePersonalizedShop } from '../hooks/usePersonalizedShop';
import { useShopFreeTrialsNewBadge } from '../hooks/useShopFreeTrialsNewBadge';
import ItemCatalogTabContainer from '../item-catalog/containers/ItemCatalogTabContainer';
import OverviewTabContainer from '../overview/containers/OverviewTabContainer';
import { useCreateShop } from '../queries/useCreateShop';
import { useGetCreatorShopConfig } from '../queries/useGetCreatorShopConfig';
import { useGetShopFeatureEligibility } from '../queries/useGetShopFeatureEligibility';
import { useUpdateEntryPoints } from '../queries/useUpdateEntryPoints';
import type { PersonalizedShopsTab } from '../types';

function PersonalizedShopsPageContent({ universeId }: { universeId: number }) {
  const router = useRouter();
  const { translate, translateWithNamespace } = useTranslation();

  useHasSeenPersonalizedShops(universeId, { setOnMount: true });
  const { isShown: isFreeTrialsNewBadgeShown, dismiss: dismissFreeTrialsNewBadge } =
    useShopFreeTrialsNewBadge(universeId);

  const handleTabChange = useCallback(
    (tab: string) => {
      if (tab === ('free-trials' satisfies PersonalizedShopsTab)) {
        dismissFreeTrialsNewBadge();
      }
    },
    [dismissFreeTrialsNewBadge],
  );

  const {
    data: shop,
    isLoading: isShopLoading,
    isError: isShopError,
  } = usePersonalizedShop(universeId);
  const { data: permissions } = useUniversePermissions(universeId);
  const { mutate: createShop, isPending: isCreateShopPending } = useCreateShop(universeId, [
    { name: GLOBAL_ICON_ENTRY_POINT_NAME, isEnabled: false },
  ]);
  const { mutate: updateEntryPoints } = useUpdateEntryPoints(universeId);

  const shopIsMissing = !isShopLoading && !isShopError && !shop;
  const canMonetize = !!permissions?.canMonetize;
  const canViewShop = !!permissions?.canViewAnalytics;
  const shopId = shop?.shopId;
  const { isLoading: isShopConfigLoading, isError: isShopConfigError } =
    useGetCreatorShopConfig(shopId);

  const { data: isGamePassTrialsEnabled = false } = useGetShopFeatureEligibility({
    select: (data) => data.isGamePassTrialsEnabled ?? false,
  });
  const isFreeTrialsBannerShown = useIsFreeTrialsPromotionBannerShown(universeId);
  const noGlobalIconEntryPoint =
    !!shop && !shop.entryPoints.some((ep) => ep.name === GLOBAL_ICON_ENTRY_POINT_NAME);

  // Lazy backfill the shop config - if there is no personalized shop config yet, create it.
  useEffect(() => {
    if (shopIsMissing && (canMonetize || canViewShop)) {
      createShop();
    }
  }, [shopIsMissing, canMonetize, canViewShop, createShop]);

  // Backfill entry points for shops that were created without the global icon entry point
  useEffect(() => {
    if (noGlobalIconEntryPoint && shopId !== undefined && (canMonetize || canViewShop)) {
      updateEntryPoints({
        shopId,
        entryPoints: [{ name: GLOBAL_ICON_ENTRY_POINT_NAME, isEnabled: false }],
      });
    }
  }, [noGlobalIconEntryPoint, shopId, updateEntryPoints, canMonetize, canViewShop]);

  if (isShopLoading || isCreateShopPending || isShopConfigLoading) {
    return <ProgressCircleLoader />;
  }

  if (isShopError || isShopConfigError) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={router.reload}
      />
    );
  }

  if (!shop) {
    return (
      <EmptyState
        title={translate('Heading.ItemCatalog')}
        description={translate('Message.NoItemsFound')}
        size='small'
        illustration='chart'
      />
    );
  }

  const tabs: TabConfig<PersonalizedShopsTab>[] = [
    {
      key: 'overview',
      label: translate('Heading.Overview'),
      content: <OverviewTabContainer universeId={universeId} shopId={shop.shopId} />,
    },
    {
      key: 'item-catalog',
      label: translate('Heading.ItemCatalog'),
      content: <ItemCatalogTabContainer universeId={universeId} shopId={shop.shopId} />,
    },
  ];

  if (isGamePassTrialsEnabled) {
    tabs.push({
      key: 'free-trials',
      label: translate('Heading.FreeTrials'),
      badge: isFreeTrialsNewBadgeShown && (
        <Badge
          label={translateWithNamespace(TranslationNamespace.Navigation, 'Label.New')}
          variant='Emphasis'
          size='Small'
          shape='Box'
        />
      ),
      content: (
        <UniverseAnalyticsTabLayoutProviders>
          <FreeTrialsTabContainer universeId={universeId} />
        </UniverseAnalyticsTabLayoutProviders>
      ),
    });
  }

  return (
    <div className='flex flex-col gap-xxlarge margin-bottom-medium'>
      {/* Wait for this to fully load before showing the banner */}
      {isFreeTrialsBannerShown !== undefined &&
        (isFreeTrialsBannerShown ? (
          <FreeTrialsPromotionBanner universeId={universeId} />
        ) : (
          <PersonalizedShopPromotionBanner universeId={universeId} />
        ))}
      <GenericTabbedPageLayout tabs={tabs} defaultTab='overview' onTabChange={handleTabChange} />
    </div>
  );
}

export default withTranslation(PersonalizedShopsPageContent, [
  TranslationNamespace.Error,
  TranslationNamespace.Navigation,
  TranslationNamespace.Table,
  TranslationNamespace.Creations,
  TranslationNamespace.PersonalizedShop,
  TranslationNamespace.ProductTrials,
]);
