import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import itemConfigurationClient from '@modules/clients/itemconfiguration';

export const restockEligibilityQueryKey = (collectibleItemId: string) =>
  ['restockEligibility', collectibleItemId] as const;

export const restockingFeesQueryKey = (collectibleItemId: string, additionalQuantity: number) =>
  ['restockingFees', collectibleItemId, additionalQuantity] as const;

export interface RestockState {
  originalQuantity?: number;
  hasBeenRestocked: boolean;
  restockingFee?: number;
  restockEligible: boolean;
  restockIneligibilityReason?: string;
  maxRestockQuantityPerOp?: number;
}

export interface RestockStateActions {
  setOriginalQuantity: (qty: number | undefined) => void;
  setHasBeenRestocked: (val: boolean) => void;
}

export interface RestockApiClient {
  getRestockEligibility: typeof itemConfigurationClient.getRestockEligibility;
  getRestockingFees: typeof itemConfigurationClient.getRestockingFees;
}

interface UseRestockStateParams {
  collectibleItemId?: string;
  quantity?: number;
  client?: RestockApiClient;
}

export function useRestockState({
  collectibleItemId,
  quantity,
  client = itemConfigurationClient,
}: UseRestockStateParams): [RestockState, RestockStateActions] {
  const [originalQuantity, setOriginalQuantity] = useState<number>();
  const [hasBeenRestockedOverride, setHasBeenRestockedOverride] = useState<boolean>();

  const id = collectibleItemId ?? '';

  const eligibilityQuery = useQuery({
    queryKey: restockEligibilityQueryKey(id),
    queryFn: () => client.getRestockEligibility(id),
    enabled: id !== '',
  });
  const eligibility = eligibilityQuery.data;

  const additionalQty =
    quantity && originalQuantity && quantity > originalQuantity ? quantity - originalQuantity : 0;

  const feeQuery = useQuery({
    queryKey: restockingFeesQueryKey(id, additionalQty),
    queryFn: () => client.getRestockingFees(id, additionalQty),
    enabled: id !== '' && additionalQty > 0,
  });

  const state = {
    originalQuantity,
    hasBeenRestocked: hasBeenRestockedOverride ?? eligibility?.hasBeenRestocked ?? false,
    restockingFee: additionalQty > 0 ? feeQuery.data?.restockingFeeInRobux : undefined,
    restockEligible: eligibility?.isEligible ?? false,
    restockIneligibilityReason: eligibility?.ineligibilityReason,
    maxRestockQuantityPerOp: eligibility?.maxRestockQuantityPerOperation,
  } satisfies RestockState;

  const actions = {
    setOriginalQuantity,
    setHasBeenRestocked: setHasBeenRestockedOverride,
  } satisfies RestockStateActions;

  return [state, actions];
}
