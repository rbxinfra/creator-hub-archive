import { useMemo } from 'react';
import Router from 'next/router';
import useUniverseId from './useUniverseId';

export enum CommercePathname {
  Commerce = '/dashboard/creations/experiences/[id]/monetization/commerce',
  CreateProducts = '/dashboard/creations/experiences/[id]/monetization/commerce/create-products',
  DraftProducts = '/dashboard/creations/experiences/[id]/monetization/commerce/draft-products',
}

export enum CommerceTab {
  CommerceItems = 'ImportedCatalog',
  CommerceProducts = 'Creations',
}

const useCommerceNavigation = () => {
  const universeId = useUniverseId();

  return useMemo(() => {
    return {
      navigateToCommerce: (tab?: CommerceTab) => {
        const query = tab ? { id: universeId, tab } : { id: universeId };

        void Router.push({
          pathname: CommercePathname.Commerce,
          query,
        });
      },
      navigateToCommerceProductsTab: () => {
        void Router.push({
          pathname: CommercePathname.Commerce,
          query: { id: universeId, tab: CommerceTab.CommerceProducts },
        });
      },
      navigateToCommerceCreateProducts: () => {
        void Router.push({
          pathname: CommercePathname.CreateProducts,
          query: { id: universeId },
        });
      },
      navigateToCommerceDraftProducts: () => {
        void Router.push({
          pathname: CommercePathname.DraftProducts,
          query: { id: universeId },
        });
      },
    };
  }, [universeId]);
};

export default useCommerceNavigation;
