export const UNIFIED_MATCHES_HREF = '/dashboard/ip/matches';
export const UNIFIED_GAMES_MATCHES_HREF = `${UNIFIED_MATCHES_HREF}?tab=games`;
export const UNIFIED_AVATAR_MATCHES_HREF = `${UNIFIED_MATCHES_HREF}?tab=avatar`;
export const UNIFIED_DEVELOPMENT_MATCHES_HREF = `${UNIFIED_MATCHES_HREF}?tab=development`;
export const LICENSE_REQUESTS_HREF = '/dashboard/ip/license-requests';

const getSingleQueryValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export const getRightsMatchesRedirectHref = (tab: string | string[] | undefined) => {
  switch (getSingleQueryValue(tab)?.toLowerCase()) {
    case 'avatar':
      return UNIFIED_AVATAR_MATCHES_HREF;
    case 'development':
      return UNIFIED_DEVELOPMENT_MATCHES_HREF;
    case undefined:
    default:
      return UNIFIED_GAMES_MATCHES_HREF;
  }
};

export const getLicenseManagerMatchesRedirectHref = (tab: string | string[] | undefined) => {
  switch (getSingleQueryValue(tab)) {
    case 'AvatarItems':
      return UNIFIED_AVATAR_MATCHES_HREF;
    case 'MyRequests':
      return LICENSE_REQUESTS_HREF;
    case undefined:
    default:
      return UNIFIED_GAMES_MATCHES_HREF;
  }
};
