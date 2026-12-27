import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import { useExternallyIneligibleShopItems } from '../../hooks/useExternallyIneligibleShopItems';
import ExternalEligibilityReportTable from '../components/ExternalEligibilityReportTable';

type Props = {
  universeId: number;
};

function ExternalEligibilityReportTableContainer({ universeId }: Props) {
  const router = useRouter();
  const { translate } = useTranslation();
  const { shopId, items, isLoading, isAllItemsLoaded, isError } =
    useExternallyIneligibleShopItems(universeId);
  const shouldRedirectToShop =
    !isLoading && !isError && (shopId === undefined || items.length === 0);
  const shopUrl = dashboard.getPersonalizedShopsUrl(universeId);

  useEffect(() => {
    if (shouldRedirectToShop && router.asPath !== shopUrl) {
      void router.replace(shopUrl);
    }
  }, [router, shopUrl, shouldRedirectToShop]);

  if (isLoading) {
    return <ProgressCircleLoader />;
  }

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

  if (shopId === undefined || items.length === 0) {
    return <ProgressCircleLoader />;
  }

  return (
    <ExternalEligibilityReportTable
      shopId={shopId}
      items={items}
      isAllItemsLoaded={isAllItemsLoaded}
    />
  );
}

export default ExternalEligibilityReportTableContainer;
