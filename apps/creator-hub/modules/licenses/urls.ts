import { getProductionCreatorHubUrl, resolveUrl } from '@rbx/env-utils';
import getContentStandardsBucketDomain from './utils/getContentStandardsBucketDomain';

export const AGREEMENT_MANAGER_CREATOR_REQUESTS_HREF =
  '/dashboard/license-manager/creator-agreements?tab=requests';
export const EXPLORE_LICENSES_HREF = '/explore/licenses';

export const EXPLORE_LISTING_DETAILS = (listingId: string) => `/explore/licenses/${listingId}`;

const UTM_QUERY_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
] as const;

export type LicenseAttributionQuery = Record<string, string | string[] | undefined>;

function appendUtmAttribution(searchParams: URLSearchParams, query: LicenseAttributionQuery): void {
  for (const key of UTM_QUERY_KEYS) {
    const value = query[key];
    const normalizedValue = Array.isArray(value) ? value[0] : value;
    if (normalizedValue != null && normalizedValue !== '') {
      searchParams.set(key, normalizedValue);
    }
  }
}

function appendAttributionToPath(path: string, query: LicenseAttributionQuery): string {
  const searchParams = new URLSearchParams();
  appendUtmAttribution(searchParams, query);

  const attribution = searchParams.toString();
  return attribution === '' ? path : `${path}?${attribution}`;
}

export const EXPLORE_LICENSES_WITH_ATTRIBUTION = (query: LicenseAttributionQuery = {}): string =>
  appendAttributionToPath(EXPLORE_LICENSES_HREF, query);

export const EXPLORE_LISTING_DETAILS_WITH_ATTRIBUTION = (
  listingId: string,
  query: LicenseAttributionQuery = {},
): string => appendAttributionToPath(EXPLORE_LISTING_DETAILS(listingId), query);

/** Query key on the license request URL; values are {@link LicenseRequestCancelReturnTo}. */
export const LICENSE_REQUEST_RETURN_TO_QUERY = 'returnTo';

/** Where to send the user if they cancel out of the license request flow. */
export const LicenseRequestCancelReturnTo = {
  /** Listing details page (`/explore/licenses/:listingId`). Default when the query param is omitted. */
  ListingDetails: 'listing',
  /** Public licenses catalog (`/explore/licenses`). */
  LicensesCatalog: 'catalog',
} as const;

export type LicenseRequestCancelReturnToValue =
  (typeof LicenseRequestCancelReturnTo)[keyof typeof LicenseRequestCancelReturnTo];

export const LICENSE_APPLY_HREF = (
  listingId: string,
  licenseId: string,
  cancelReturnTo?: LicenseRequestCancelReturnToValue,
  attributionQuery: LicenseAttributionQuery = {},
): string => {
  const path = `/explore/licenses/${listingId}/${licenseId}/request`;
  const searchParams = new URLSearchParams();
  if (cancelReturnTo === LicenseRequestCancelReturnTo.LicensesCatalog) {
    searchParams.set(LICENSE_REQUEST_RETURN_TO_QUERY, LicenseRequestCancelReturnTo.LicensesCatalog);
  }
  appendUtmAttribution(searchParams, attributionQuery);

  const query = searchParams.toString();
  return query === '' ? path : `${path}?${query}`;
};

export const CONTENT_STANDARDS_HREF = (documentId: string) =>
  `${getContentStandardsBucketDomain()}/${documentId}`;

export const ROBLOX_EXPLORE_LICENSES_HREF = `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/ip-licensing`;
export const CREATOR_PITCH_HREF = `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/ip-licensing/creators#pitch-details`;

const CREATOR_HUB_DOCS_BASE_URL =
  process.env.targetEnvironment === 'production'
    ? getProductionCreatorHubUrl(process.env.buildTarget)
    : `https://create.${process.env.targetEnvironment}.robloxlabs.com`;

export const MARKETPLACE_FEES_AND_COMMISSIONS_HREF = `${CREATOR_HUB_DOCS_BASE_URL}/docs/marketplace/marketplace-fees-and-commissions`;
export const ROBLOX_TERMS_OF_USE_HREF = resolveUrl(
  'robloxTermsOfUseUrl',
  process.env.targetEnvironment,
  process.env.buildTarget,
);
