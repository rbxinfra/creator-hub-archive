/**
 * ⚠️ DEPRECATED — Client Settings.
 *
 * Do NOT add new flags here. Use Runtime Feature Flags (`@rbx/flags`, configured from
 * `configurations/*.yml`) for all new feature flags — see `docs/FEATURE_FLAGS.md`.
 * This registry is retained only to maintain existing settings until they are migrated
 * or removed (CRF-7125).
 */

/**
 * This registry is the single source of truth for all frontend client settings managed by admin site.
 * keep consistent with Roblox.Platform.ClientSettings.Properties.ClientApplications value for CreatorDashboard
 *   Prod: https://admin.simulprod.com/application-settings?groupName=Roblox.Platform.ClientSettings.Properties.ClientApplications&namePattern=CreatorDashboard
 *   Sitetest1: https://admin.sitetest1.simulpong.com/application-settings?groupName=Roblox.Platform.ClientSettings.Properties.ClientApplications&namePattern=CreatorDashboard&valuePattern=
 */
export enum FeatureFlagName {
  enableImageTranslationEnrollment = 'enableImageTranslationEnrollment',
  enableImageTranslationListingTab = 'enableImageTranslationListingTab',
  enableSharedTranslationListComponents = 'enableSharedTranslationListComponents',
  enableIpPlatformMatchesTableEsIndexImprovements = 'enableIpPlatformMatchesTableEsIndexImprovements',
}

export type FeatureFlagValue = string | number | boolean;

// Helper preserves literal value types per key and enforces all enum keys are present
const defineFeatureFlagDefaults = <T extends { readonly [K in FeatureFlagName]: FeatureFlagValue }>(
  t: T,
) => t;

export const featureFlagDefaults = defineFeatureFlagDefaults({
  [FeatureFlagName.enableImageTranslationEnrollment]: false,
  [FeatureFlagName.enableImageTranslationListingTab]: false,
  [FeatureFlagName.enableSharedTranslationListComponents]: false,
  [FeatureFlagName.enableIpPlatformMatchesTableEsIndexImprovements]: false,
} as const);
