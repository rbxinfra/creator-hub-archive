// Hardcoded upsell banner URLs (formerly the establishTrustUpsell* client settings,
// removed in the CRF-7125 flag cleanup — they were never overridden in prod).
export const ESTABLISH_TRUST_UPSELL_GET_STARTED_URL =
  'https://www.roblox.com/my/account?creatorCollaboration';
export const ESTABLISH_TRUST_UPSELL_VIEW_DETAILS_URL =
  'https://devforum.roblox.com/t/age-check-notifications-in-studio-and-creator-hub/4117693';

// Hardcoded age-verification upsell banner values (formerly the ageVerificationUpsell*
// client settings, removed in the CRF-7125 flag cleanup). These are the values that were
// live in prod at cleanup time: the URLs match prod, the start/high-priority dates match
// the shipped defaults, and the end date reflects the prod override extending the window
// to 2030-01-01 (the banner window is start <= now < end).
export const AGE_VERIFICATION_UPSELL_GET_STARTED_URL =
  'https://www.roblox.com/my/account?creatorCollaboration';
export const AGE_VERIFICATION_UPSELL_VIEW_DETAILS_URL =
  'https://devforum.roblox.com/t/age-check-notifications-in-studio-and-creator-hub/4117693';
export const AGE_VERIFICATION_UPSELL_BANNER_START_DATE = '2025-12-03T00:00:00.000Z';
export const AGE_VERIFICATION_UPSELL_BANNER_END_DATE = '2030-01-01T00:00:00.000Z';
export const AGE_VERIFICATION_UPSELL_BANNER_HIGH_PRIORITY_DATE = '2026-01-21T00:00:00.000Z';
