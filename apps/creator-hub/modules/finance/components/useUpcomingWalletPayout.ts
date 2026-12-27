import { useQuery } from '@tanstack/react-query';
import {
  CreatorWalletsApiError,
  Currency,
  DateUnavailableReason,
  EstimatedArrivalUnavailableReason,
  EstimateUnavailableReason,
  moneyAttosToNumber,
  type GetWalletEarningsEstimateResponse,
  type GetWalletUpcomingPayoutsResponse,
  type MoneyAttos,
  type UpcomingPayout,
} from '@rbx/creator-wallets/core';
import creatorWalletsClient from '@modules/clients/creatorWallets';
import { creatorWalletsKeys } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';

// The estimate identifies the disbursement day by its UTC date, and the card shows that UTC date.
// Payouts start at Disbursement Orchestrator's daily 17:00 UTC opening, so that is the moment kept.
const PAYOUT_OPENING_UTC_HOUR = 17;

/** Amounts are shown, and compared against $0.00, in whole cents. */
const CENTS_PER_DOLLAR = 100;
const ATTOS_PER_CENT = 1e16;

/**
 * gRPC status messages from creator-wallets-api's `GetWalletUpcomingPayouts`. The endpoint answers
 * `PermissionDenied` while its `UpcomingPayouts:Enabled` rollout gate is off, and `FailedPrecondition`
 * when the creator's wallet lacks active, unrestricted Earn.
 */
const UPCOMING_PAYOUTS_NOT_ENABLED = 'upcoming_payouts_not_enabled';
const WALLET_EARN_NOT_ELIGIBLE = 'wallet_earn_not_eligible';

/**
 * HTTP statuses meaning the endpoint isn't served yet: the public gateway has no route for it
 * (404), or the backend doesn't implement the RPC yet (gRPC `Unimplemented`, 501).
 */
const ENDPOINT_NOT_AVAILABLE_STATUSES: ReadonlySet<number> = new Set([404, 501]);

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
    throw new TypeError('Missing USD payout amount');
  }
  const amount = moneyAttosToNumber(money) ?? 0;
  if (!Number.isFinite(amount) || amount < 0) {
    throw new TypeError('Invalid payout amount');
  }
  return amount;
};

/**
 * Truncates to whole cents, never rounding up: a payout can't include a fractional cent, so $3.0058
 * shows as $3.00. Works from the integer fields, since `amount * 100` can land just below a cent.
 */
const usdCents = (money: MoneyAttos | undefined): number => {
  usdAmount(money);
  const cents =
    (money?.units ?? 0) * CENTS_PER_DOLLAR + Math.floor((money?.attos ?? 0) / ATTOS_PER_CENT);
  return cents / CENTS_PER_DOLLAR;
};

export type PayoutEstimate = {
  amountUsd: number;
  /** The payout day's opening, to be shown as its UTC date. Absent when no day is promised. */
  estimatedArrival?: Date;
  isBelowMinimum: boolean;
  /** The wallet's pre-tax minimum payout, sent only while the payout is below it. */
  minimumUsd?: number;
};

export type UpcomingWalletPayouts = {
  /**
   * Absent when there is no next payout, or it is under one cent. The earnings-estimate fallback
   * keeps sub-cent earnings, which show as $0.00 with their arrival date.
   */
  next?: PayoutEstimate;
  /** Absent when there is no following payout, or it is under one cent. */
  following?: PayoutEstimate;
  inReviewUsd: number;
  /** The next payout estimate is unavailable. The in-review amount is independent. */
  estimateUnavailable: boolean;
  /** Payouts are paused platform-wide, which the overview explains in its own alert. */
  payoutsPaused: boolean;
  /** The wallet can't receive payouts (moderation, safety hold, missing earn capability). */
  walletRestricted: boolean;
};

const WALLET_RESTRICTED: UpcomingWalletPayouts = {
  inReviewUsd: 0,
  estimateUnavailable: false,
  payoutsPaused: false,
  walletRestricted: true,
};

const toEstimate = (payout: UpcomingPayout | undefined): PayoutEstimate | undefined => {
  if (!payout) {
    return undefined;
  }
  const amountUsd = usdCents(payout.estimatedPostTaxAmount);
  const isBelowMinimum = payout.dateUnavailableReason === DateUnavailableReason.BelowMinimum;
  if (amountUsd === 0 && (!isBelowMinimum || usdAmount(payout.estimatedPostTaxAmount) === 0)) {
    return undefined;
  }
  return {
    amountUsd,
    ...(payout.estimatedArrivalTime && {
      estimatedArrival: toPayoutOpening(payout.estimatedArrivalTime),
    }),
    isBelowMinimum,
    ...(isBelowMinimum &&
      payout.minimumPayoutAmount && { minimumUsd: usdCents(payout.minimumPayoutAmount) }),
  };
};

export function toUpcomingPayouts(
  response: GetWalletUpcomingPayoutsResponse,
): UpcomingWalletPayouts {
  const payouts = [response.nextPayout, response.followingPayout];
  const hasReason = (reason: DateUnavailableReason) =>
    payouts.some((payout) => payout?.dateUnavailableReason === reason);
  const next = toEstimate(response.nextPayout);
  const following = toEstimate(response.followingPayout);
  return {
    ...(next && { next }),
    ...(following && { following }),
    inReviewUsd: usdCents(response.remainingPostTaxAmount),
    estimateUnavailable:
      response.estimateUnavailableReason === EstimateUnavailableReason.EarningsUnavailable,
    // The response-level flag holds even when both payouts are absent; it is itself absent when
    // the disbursement calendar couldn't be read, leaving only the payouts' own reasons.
    payoutsPaused: response.platformPayoutsPaused ?? hasReason(DateUnavailableReason.PayoutsPaused),
    walletRestricted: hasReason(DateUnavailableReason.NotEarnEligible),
  };
}

/**
 * The earnings estimate has a single post-tax total and no in-review amount, so it fills only the
 * next payout. Used until the upcoming-payouts endpoint is routed, deployed, and enabled.
 */
export function fromEarningsEstimate(
  estimate: GetWalletEarningsEstimateResponse,
): UpcomingWalletPayouts {
  // Untruncated gross decides whether there are earnings, so sub-cent earnings keep their payout
  // and arrival date rather than reading as none; the card shows the truncated post-tax amount.
  const hasEarnings = usdAmount(estimate.grossAmount) > 0;
  const amountUsd = usdCents(estimate.estimatedPostTaxAmount);
  return {
    ...(hasEarnings && {
      next: {
        amountUsd,
        ...(estimate.estimatedArrivalTime && {
          estimatedArrival: toPayoutOpening(estimate.estimatedArrivalTime),
        }),
        isBelowMinimum: false,
      },
    }),
    inReviewUsd: 0,
    estimateUnavailable: false,
    payoutsPaused:
      estimate.estimatedArrivalUnavailableReason ===
      EstimatedArrivalUnavailableReason.PayoutsPaused,
    walletRestricted: false,
  };
}

const asString = (value: unknown) => (typeof value === 'string' ? value : undefined);

type RpcErrorFields = { message?: string; grpcStatusCode?: string };

/**
 * Errors come back either as `{ code, message, details }` or in the gateway's own
 * `{ Message, GrpcStatusCode, GrpcDetail }` shape.
 */
const getRpcErrorFields = (err: unknown): RpcErrorFields => {
  if (!(err instanceof CreatorWalletsApiError)) {
    return {};
  }
  const { body } = err;
  if (typeof body !== 'object' || body === null) {
    return {};
  }
  return {
    message:
      ('message' in body ? asString(body.message) : undefined) ??
      ('Message' in body ? asString(body.Message) : undefined),
    grpcStatusCode: 'GrpcStatusCode' in body ? asString(body.GrpcStatusCode) : undefined,
  };
};

const isEndpointNotAvailable = (err: unknown, grpcStatusCode: string | undefined): boolean =>
  grpcStatusCode === 'Unimplemented' ||
  (err instanceof CreatorWalletsApiError && ENDPOINT_NOT_AVAILABLE_STATUSES.has(err.status));

async function fetchUpcomingPayouts(signal: AbortSignal | undefined) {
  try {
    return toUpcomingPayouts(await creatorWalletsClient.getWalletUpcomingPayouts({ signal }));
  } catch (err) {
    const { message, grpcStatusCode } = getRpcErrorFields(err);
    // A wallet without Earn is a state to show, not a failure to retry.
    if (message === WALLET_EARN_NOT_ELIGIBLE) {
      return WALLET_RESTRICTED;
    }
    // Until the gateway route, the backend, and its gate are all live, keep showing the earnings
    // estimate the card used before.
    if (message === UPCOMING_PAYOUTS_NOT_ENABLED || isEndpointNotAvailable(err, grpcStatusCode)) {
      return fromEarningsEstimate(
        await creatorWalletsClient.getWalletEarningsEstimate(undefined, { signal }),
      );
    }
    throw err;
  }
}

/**
 * Live upcoming payouts for the signed-in creator's own wallet; failures never become a zero payout.
 * The endpoint has no group variant, so group wallets don't query it.
 */
export const useUpcomingWalletPayout = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: creatorWalletsKeys.walletUpcomingPayouts(),
    queryFn: ({ signal }) => fetchUpcomingPayouts(signal),
    staleTime: 30_000,
    enabled,
  });
