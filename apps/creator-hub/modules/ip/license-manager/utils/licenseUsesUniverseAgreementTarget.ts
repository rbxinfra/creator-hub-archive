import { LicenseType } from '@rbx/client-content-licensing-api/v1';

/**
 * Experience licenses target a universe. Avatar Marketplace agreements target
 * the creator (User or Group), so list/detail views must not hydrate game details.
 */
export function licenseUsesUniverseAgreementTarget(licenseType?: LicenseType): boolean {
  return licenseType !== LicenseType.MarketplaceSale;
}
