import type { ParsedUrlQuery } from 'node:querystring';
import { FinanceOverviewRoute } from './robloxWalletRoutes';

export const WalletTaxSubmissionRoute = '/dashboard/devex/taxes/taxsubmission';

/** Tells the tax submission page where to send the creator when they leave it. */
export const TAX_RETURN_TO_QUERY = 'returnTo';
export const TaxReturnTo = {
  WalletOverview: 'walletOverview',
} as const;

/** Tells the finance overview which wallet setup step the creator just finished. */
export const WALLET_SETUP_QUERY = 'walletSetup';
export const WalletSetupStep = {
  TaxSubmitted: 'taxSubmitted',
} as const;

export const WalletSetupTaxSubmissionHref = `${WalletTaxSubmissionRoute}?${TAX_RETURN_TO_QUERY}=${TaxReturnTo.WalletOverview}`;

const getFirstQueryValue = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

export const isWalletOverviewTaxReturn = (query: ParsedUrlQuery): boolean =>
  getFirstQueryValue(query[TAX_RETURN_TO_QUERY]) === TaxReturnTo.WalletOverview;

/** Where the tax submission page exits to; only fixed destinations are honored. */
export const getTaxSubmissionExitHref = (query: ParsedUrlQuery, fallback: string): string =>
  isWalletOverviewTaxReturn(query) ? FinanceOverviewRoute : fallback;

/** Where Done on the tax completion screen goes; wallet setup returns to the overview. */
export const getTaxSubmissionDoneHref = (query: ParsedUrlQuery, fallback: string): string =>
  isWalletOverviewTaxReturn(query)
    ? `${FinanceOverviewRoute}?${WALLET_SETUP_QUERY}=${WalletSetupStep.TaxSubmitted}`
    : fallback;

export const isWalletSetupTaxSubmitted = (query: ParsedUrlQuery): boolean =>
  getFirstQueryValue(query[WALLET_SETUP_QUERY]) === WalletSetupStep.TaxSubmitted;
