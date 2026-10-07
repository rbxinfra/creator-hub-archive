import { isClientSessionsEnabled } from '@generated/flags/creatorAnalytics';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';

export const isObservabilityServerManagementPath = (pathname: string) =>
  pathname.includes('/observability/server-management');

/**
 * Resolves the server management URL for entry points outside the server management pages.
 * Evaluated on demand so lists of experiences don't fetch the flag once per row.
 */
export const resolveServerManagementUrl = async (universeId: number) =>
  dashboard.getServerManagementUrl(universeId, await isClientSessionsEnabled({ universeId }));
