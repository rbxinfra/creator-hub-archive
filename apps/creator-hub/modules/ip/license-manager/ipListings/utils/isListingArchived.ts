import {
  LicenseModerationStatus,
  ListingStatus,
  type LicenseResponse,
  type ListingResponse,
} from '@rbx/client-content-licensing-api/v1';

/**
 * Returns true if an IP listing is archived (either via the `archived` flag or `ListingStatus.Archived`).
 */
export const isListingArchived = (
  listing?: Pick<ListingResponse, 'archived' | 'status'> | null,
): boolean => Boolean(listing?.archived) || listing?.status === ListingStatus.Archived;

/**
 * Returns true if a license is archived (either via the `archived` flag or `LicenseModerationStatus.Archived`).
 */
export const isLicenseArchived = (
  license?: Pick<LicenseResponse, 'archived' | 'moderationStatus'> | null,
): boolean =>
  Boolean(license?.archived) || license?.moderationStatus === LicenseModerationStatus.Archived;
