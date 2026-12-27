import { useQuery } from '@tanstack/react-query';
import billingClient from '@modules/clients/billing';
import { parseDevexWithholdingEstimate } from '../cashOut/utils/devexWithholding';

type WithholdingRequest = {
  userId: number | undefined;
  robuxAmount: number;
  usdAmountMicro: number | undefined;
  /** The caller debounces amounts and combines the rollout flag with cash-out validation. */
  enabled: boolean;
};

export const getDevexWithholdingQueryKey = (
  userId: number | undefined,
  robuxAmount: number,
  usdAmountMicro: number | undefined,
  enabled: boolean,
) => ['devex', 'withholding', userId, robuxAmount, usdAmountMicro, enabled] as const;

export function useGetDevexWithholding({
  userId,
  robuxAmount,
  usdAmountMicro,
  enabled,
}: WithholdingRequest) {
  const canFetch =
    enabled &&
    process.env.buildTarget === 'global' &&
    userId !== undefined &&
    Number.isSafeInteger(userId) &&
    userId > 0 &&
    Number.isSafeInteger(robuxAmount) &&
    robuxAmount > 0 &&
    usdAmountMicro !== undefined &&
    Number.isSafeInteger(usdAmountMicro) &&
    usdAmountMicro >= 0;

  const query = useQuery({
    queryKey: getDevexWithholdingQueryKey(userId, robuxAmount, usdAmountMicro, canFetch),
    queryFn: async ({ signal }) => {
      if (!canFetch || userId === undefined || usdAmountMicro === undefined) {
        throw new Error('A withholding estimate requires an authenticated user and valid amount');
      }
      const response = await billingClient.DevexWithholdingAPI.v1DeveloperExchangeWithholdingGet(
        { usdAmountMicro },
        { signal },
      );
      return parseDevexWithholdingEstimate(response, { userId, robuxAmount, usdAmountMicro });
    },
    enabled: canFetch,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    placeholderData: undefined,
  });

  return {
    estimate: canFetch && query.isSuccess && !query.isFetching ? query.data : undefined,
    isLoading: canFetch && (query.isPending || query.isFetching),
    error: canFetch && query.isError ? query.error : null,
    refetch: query.refetch,
  };
}
