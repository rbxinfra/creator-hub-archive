import { useQuery } from '@tanstack/react-query';
import { PaymentsGatewayClient } from '@modules/clients/paymentsGateway';

export const preferentialRateProductsKey = ['paymentsGateway', 'preferentialRateProducts'] as const;

/** Robux packages sold at the Creator Wallet preferential rate, largest first. Personal wallets only. */
export const usePreferentialRateProducts = ({ enabled }: { enabled: boolean }) =>
  useQuery({
    queryKey: preferentialRateProductsKey,
    queryFn: async ({ signal }) =>
      (
        await PaymentsGatewayClient.productsApi.productsGetPreferentialRateProducts({ signal })
      ).products.toSorted((a, b) => b.robuxAmount - a.robuxAmount),
    enabled,
    staleTime: 30_000,
  });
