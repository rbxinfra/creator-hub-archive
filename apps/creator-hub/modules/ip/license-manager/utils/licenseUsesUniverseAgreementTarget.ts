import { ContentType, LicenseType } from '@rbx/client-content-licensing-api/v1';

/**
 * Experience licenses target a universe. Avatar Marketplace agreements target
 * the creator (User or Group), so list/detail views must not hydrate game details.
 * Badge-only agreements can cover either, so they go by the agreement's target.
 */
export function licenseUsesUniverseAgreementTarget(
  licenseType?: LicenseType,
  targetContentType?: ContentType | null,
): boolean {
  if (licenseType === LicenseType.InternalLicense) {
    return targetContentType === ContentType.Universe;
  }
  return licenseType !== LicenseType.MarketplaceSale;
}
