import type { DevexWithholdingResponse } from '@modules/clients/billing';

const MICRO_USD_PER_DOLLAR = 1_000_000;
const MICRO_USD_PER_CENT = 10_000;
const MAX_RATE_BPS = 10_000;

export type DevexWithholdingEstimate = {
  userId: number;
  robuxAmount: number;
  usdAmountMicro: number;
  withheldAmountUsd: number;
  withholdingRateBps: number;
  basis: 'US_SOURCE' | 'ALL_EARNINGS';
};

export function toDevexUsdAmountMicro(usdAmount: number): number | undefined {
  const microAmount = Math.round(usdAmount * MICRO_USD_PER_DOLLAR);
  return Number.isFinite(usdAmount) && usdAmount >= 0 && Number.isSafeInteger(microAmount)
    ? microAmount
    : undefined;
}

export function parseDevexWithholdingEstimate(
  response: DevexWithholdingResponse,
  request: { userId: number; robuxAmount: number; usdAmountMicro: number },
): DevexWithholdingEstimate {
  if (
    response.usdAmountMicro !== request.usdAmountMicro ||
    !Number.isSafeInteger(response.withheldAmountMicro) ||
    response.withheldAmountMicro < 0 ||
    response.withheldAmountMicro > request.usdAmountMicro ||
    response.withheldAmountMicro % MICRO_USD_PER_CENT !== 0 ||
    !Number.isInteger(response.withholdingRateBps) ||
    response.withholdingRateBps < 0 ||
    response.withholdingRateBps > MAX_RATE_BPS ||
    (response.basis !== 'US_SOURCE' && response.basis !== 'ALL_EARNINGS')
  ) {
    throw new Error('Billing returned an invalid withholding estimate');
  }

  return {
    ...request,
    withheldAmountUsd: response.withheldAmountMicro / MICRO_USD_PER_DOLLAR,
    withholdingRateBps: response.withholdingRateBps,
    basis: response.basis,
  };
}
