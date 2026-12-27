/* istanbul ignore file */
import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import {
  getTaxFormDeliveryPreference,
  signElectronicTaxFormDelivery,
  type TaxFormDeliveryPreferenceResponse,
} from '@modules/clients/creatorTaxApi';

type Options<TData = TaxFormDeliveryPreferenceResponse> = Omit<
  UseQueryOptions<TaxFormDeliveryPreferenceResponse, Error, TData>,
  'queryKey' | 'queryFn'
>;

export const taxFormDeliveryPreferenceQueryKey = () =>
  ['devex', 'taxFormDeliveryPreference'] as const;

export function useGetTaxFormDeliveryPreference<TData = TaxFormDeliveryPreferenceResponse>(
  options: Options<TData> = {},
) {
  return useQuery({
    queryKey: taxFormDeliveryPreferenceQueryKey(),
    queryFn: () => getTaxFormDeliveryPreference(),
    // Reuse the preference across page navigation; signing updates this cached value below.
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 2,
    retryDelay: 0,
    ...options,
  });
}

export function useSignElectronicTaxFormDelivery() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: { clientIdempotencyKey: string }) =>
      signElectronicTaxFormDelivery(request),
    onSuccess: (response) => {
      queryClient.setQueryData(taxFormDeliveryPreferenceQueryKey(), response);
    },
  });
}
