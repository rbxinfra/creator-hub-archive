import type { ParsedUrlQuery } from 'node:querystring';
import { FinanceOverviewRoute } from './robloxWalletRoutes';

const WalletTaxSubmissionRoute = '/dashboard/devex/taxes/taxsubmission';

/** Tells the tax submission page where to send the creator when they leave it. */
export const TAX_RETURN_TO_QUERY = 'returnTo';
export const TaxReturnTo = {
  WalletOverview: 'walletOverview',
  WalletPayout: 'walletPayout',
} as const;

/** Tells the finance overview which wallet setup step the creator just finished. */
export const WALLET_SETUP_QUERY = 'walletSetup';
export const WalletSetupStep = {
  TaxSubmitted: 'taxSubmitted',
} as const;

export type WalletTaxReturn = (typeof TaxReturnTo)[keyof typeof TaxReturnTo];

export const WalletTaxProfileHref = `/dashboard/devex/taxes?${TAX_RETURN_TO_QUERY}=${TaxReturnTo.WalletPayout}`;

export type TaxResubmissionMode = 'resubmit' | 'walletResubmit';

export const getTaxSubmissionHref = (
  returnTo: WalletTaxReturn | undefined,
  mode: 'default' | 'replace' | TaxResubmissionMode = 'default',
): string => {
  const query = new URLSearchParams(returnTo ? { [TAX_RETURN_TO_QUERY]: returnTo } : {});
  if (mode !== 'default') {
    query.set('forceNewForm', mode === 'replace' ? '1' : mode);
  }
  const search = query.toString();
  return search ? `${WalletTaxSubmissionRoute}?${search}` : WalletTaxSubmissionRoute;
};

const getFirstQueryValue = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

export const getWalletTaxReturn = (query: ParsedUrlQuery): WalletTaxReturn | undefined => {
  const target = getFirstQueryValue(query[TAX_RETURN_TO_QUERY]);
  return target === TaxReturnTo.WalletOverview || target === TaxReturnTo.WalletPayout
    ? target
    : undefined;
};

/** Where the tax submission page exits to; only fixed destinations are honored. */
export const getTaxSubmissionExitHref = (query: ParsedUrlQuery, fallback: string): string => {
  const returnTo = getWalletTaxReturn(query);
  if (returnTo === TaxReturnTo.WalletPayout) {
    return WalletTaxProfileHref;
  }
  return returnTo === TaxReturnTo.WalletOverview ? FinanceOverviewRoute : fallback;
};

/** Where Done on the tax completion screen goes; wallet setup returns to the overview. */
export const getTaxSubmissionDoneHref = (query: ParsedUrlQuery, fallback: string): string => {
  const returnTo = getWalletTaxReturn(query);
  if (returnTo === TaxReturnTo.WalletOverview) {
    return `${FinanceOverviewRoute}?${WALLET_SETUP_QUERY}=${WalletSetupStep.TaxSubmitted}`;
  }
  return returnTo === TaxReturnTo.WalletPayout ? FinanceOverviewRoute : fallback;
};

export const isWalletSetupTaxSubmitted = (query: ParsedUrlQuery): boolean =>
  getFirstQueryValue(query[WALLET_SETUP_QUERY]) === WalletSetupStep.TaxSubmitted;
