import { useQuery } from '@tanstack/react-query';
import { PaymentsGatewayClient } from '@modules/clients/paymentsGateway';

export const preferentialRateProductsKey = ['paymentsGateway', 'preferentialRateProducts'] as const;

/** Preferential-rate Robux packages, largest first, and this month's usage. Personal wallets only. */
export const usePreferentialRateProducts = ({ enabled }: { enabled: boolean }) =>
  useQuery({
    queryKey: preferentialRateProductsKey,
    queryFn: async ({ signal }) => {
      const listing = await PaymentsGatewayClient.productsApi.productsGetPreferentialRateProducts({
        signal,
      });
      return {
        ...listing,
        products: listing.products.toSorted((a, b) => b.robuxAmount - a.robuxAmount),
      };
    },
    enabled,
    staleTime: 30_000,
  });
