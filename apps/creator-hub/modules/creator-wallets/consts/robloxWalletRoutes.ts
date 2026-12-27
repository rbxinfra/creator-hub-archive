import type { ParsedUrlQuery } from 'node:querystring';

export const RobloxWalletRoute = '/dashboard/roblox-wallet';

export const RobloxWalletRfiRoute = `${RobloxWalletRoute}/rfi`;

export const FinanceOverviewRoute = '/dashboard/finance/overview';

export const WalletRfiCenterRoute = `${FinanceOverviewRoute}/rfi-center`;

/** Tells the finance overview that the creator just answered a request in the RFI Center. */
const WALLET_RFI_QUERY = 'walletRfi';
const WalletRfiSubmitted = 'submitted';
export const WalletRfiSubmittedHref = `${FinanceOverviewRoute}?${WALLET_RFI_QUERY}=${WalletRfiSubmitted}`;

export const isWalletRfiSubmitted = (query: ParsedUrlQuery): boolean => {
  const value = query[WALLET_RFI_QUERY];
  return (Array.isArray(value) ? value[0] : value) === WalletRfiSubmitted;
};
