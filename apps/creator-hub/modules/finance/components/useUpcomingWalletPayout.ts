import { useQuery } from '@tanstack/react-query';
import {
  Currency,
  EstimatedArrivalUnavailableReason,
  moneyAttosToNumber,
  type GetWalletEarningsEstimateResponse,
  type MoneyAttos,
  type WalletTarget,
} from '@rbx/creator-wallets/core';
import creatorWalletsClient from '@modules/clients/creatorWallets';
import { creatorWalletsKeys } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';

// The estimate identifies the disbursement day by its UTC date; payouts start at Disbursement
// Orchestrator's daily 17:00 UTC opening, so that is the moment shown in the user's time zone.
const PAYOUT_OPENING_UTC_HOUR = 17;

const toPayoutOpening = (disbursementDay: Date): Date =>
  new Date(
    Date.UTC(
      disbursementDay.getUTCFullYear(),
      disbursementDay.getUTCMonth(),
      disbursementDay.getUTCDate(),
      PAYOUT_OPENING_UTC_HOUR,
    ),
  );

const usdAmount = (money: MoneyAttos | undefined): number => {
  if (!money || money.currency !== Currency.Usd) {
    throw new TypeError('Missing USD earnings amount');
  }
  const amount = moneyAttosToNumber(money) ?? 0;
  if (!Number.isFinite(amount) || amount < 0) {
    throw new TypeError('Invalid earnings amount');
  }
  return amount;
};

export function toUpcomingPayout(estimate: GetWalletEarningsEstimateResponse) {
  const gross = usdAmount(estimate.grossAmount);
  const net = usdAmount(estimate.estimatedPostTaxAmount);
  // Validate only: the card shows post-tax, but a malformed withholding still rejects the estimate.
  usdAmount(estimate.estimatedWithheldAmount);
  return {
    status: gross === 0 ? ('none' as const) : ('active' as const),
    amountUsd: Math.round(net * 100) / 100,
    estimatedArrival:
      estimate.estimatedArrivalTime && toPayoutOpening(estimate.estimatedArrivalTime),
    payoutsPaused:
      estimate.estimatedArrivalUnavailableReason ===
      EstimatedArrivalUnavailableReason.PayoutsPaused,
  };
}

/** Live estimate scoped to the selected wallet; failures never become a zero payout. */
export const useUpcomingWalletPayout = (target?: WalletTarget) => {
  const groupId = target?.groupId;
  return useQuery({
    queryKey: creatorWalletsKeys.walletEarningsEstimate(groupId),
    queryFn: async ({ signal }) =>
      toUpcomingPayout(await creatorWalletsClient.getWalletEarningsEstimate(groupId, { signal })),
    staleTime: 30_000,
  });
};
