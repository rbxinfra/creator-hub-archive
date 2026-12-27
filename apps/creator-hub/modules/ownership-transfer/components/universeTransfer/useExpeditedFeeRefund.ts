import { useMemo } from 'react';
import { PublishingFeeStatusEnum } from '@rbx/client-core-content-api/v1';
import { useUniverseAudienceReach } from '@modules/audience-reach/v2/hooks/useUniverseAudienceReach';

export type TExpeditedFeeRefund = {
  /** When the new owner can request the refund. Undefined when core-content omits the date. */
  refundAvailableAt?: Date;
};

/**
 * The refund details of the experience's paid expedited publishing fee, or undefined when there is
 * no paid fee to refund. The data comes from the audience reach that the manage audience page shows,
 * so both pages agree and no second request is needed. A failed lookup yields undefined and never
 * blocks the transfer.
 *
 * Pass `enabled` as true once the transfer dialog opens so the request starts before the owner
 * reaches the owner selection stage.
 */
const useExpeditedFeeRefund = (
  universeId: number | undefined,
  enabled: boolean,
): TExpeditedFeeRefund | undefined => {
  const { data: audienceReach } = useUniverseAudienceReach(universeId ?? 0, { enabled });
  const expeditedFee = audienceReach?.expeditedPublishingFee;
  const isPaid = expeditedFee?.status === PublishingFeeStatusEnum.Paid;
  // The same cache entry can be filled by a fetch that skips date parsing, so the value may be a string.
  // Key on the timestamp so a refetch with unchanged data keeps the same result and Date.
  const refundAvailableAtMs = expeditedFee?.refundAvailableAt
    ? new Date(expeditedFee.refundAvailableAt).getTime()
    : undefined;

  return useMemo(() => {
    if (!isPaid) {
      return undefined;
    }
    return {
      refundAvailableAt:
        refundAvailableAtMs === undefined ? undefined : new Date(refundAvailableAtMs),
    };
  }, [isPaid, refundAvailableAtMs]);
};

export default useExpeditedFeeRefund;
