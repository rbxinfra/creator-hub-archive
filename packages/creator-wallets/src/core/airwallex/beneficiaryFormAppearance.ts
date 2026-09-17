import type { Payouts } from '@airwallex/components-sdk';

/**
 * Airwallex seed color to Foundation token. Airwallex expands these seeds
 * into its full semantic palette, and any seed left out falls back to their
 * own default for the active `mode`. So a token we cannot resolve must be
 * omitted rather than defaulted to a Roblox color — a hard-coded light value
 * paired with `mode: 'dark'` renders as unreadable light-on-light text.
 * @see https://www.airwallex.com/docs/payouts/beneficiaries/embedded-beneficiary-component
 */
const SEED_TOKENS: readonly (readonly [
  keyof Payouts.BeneficiaryFormAppearanceVariables,
  string,
])[] = [
  ['colorBackground', '--color-surface-0'],
  ['colorBrand', '--color-action-emphasis-background'],
  ['colorError', '--color-system-alert'],
  ['colorSuccess', '--color-system-success'],
  ['colorText', '--color-content-emphasis'],
];

/**
 * Reads the Foundation theme active on `container` and maps it to
 * Airwallex's `appearance` option. Returns `undefined` when there is
 * nothing to read from (server render, or before the container is
 * mounted), which tells the SDK to use its own default theme instead of a
 * half-populated one.
 */
export const getBeneficiaryFormAppearance = (
  container?: Element,
): Payouts.BeneficiaryFormAppearance | undefined => {
  if (typeof window === 'undefined' || !container) {
    return undefined;
  }

  const styles = window.getComputedStyle(container);
  const variables: Payouts.BeneficiaryFormAppearanceVariables = {};

  for (const [seed, token] of SEED_TOKENS) {
    const value = styles.getPropertyValue(token).trim();
    if (value) {
      variables[seed] = value;
    }
  }

  const isDarkMode =
    styles.getPropertyValue('--config-color-mode-is-dark').trim().toLowerCase() === 'true';

  return {
    mode: isDarkMode ? 'dark' : 'light',
    variables,
  };
};
