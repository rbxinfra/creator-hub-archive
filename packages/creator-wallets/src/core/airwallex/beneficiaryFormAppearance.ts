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
 * Whether Foundation renders the area around `container` in dark mode.
 *
 * Foundation's color mode classes (`color-mode-dark`, formerly `dark-theme`)
 * set `color-scheme: dark`, and its colors resolve through `light-dark()`.
 * Current Foundation builds no longer ship `--config-color-mode-is-dark`, so
 * the color scheme is the reliable signal.
 * It is read from the parent because the mount container resets its own
 * scheme to `normal`.
 *
 * `mode` must agree with the seed colors. Airwallex derives the select
 * controls from `mode` alone, so dark seeds with `mode: 'light'` paint light
 * selects on a dark form.
 */
const isFoundationDarkMode = (container: Element): boolean => {
  const themeRoot = container.parentElement ?? document.documentElement;
  const colorScheme = window
    .getComputedStyle(themeRoot)
    .getPropertyValue('color-scheme')
    .trim()
    .split(/\s+/);
  if (colorScheme.includes('dark') && !colorScheme.includes('light')) {
    return true;
  }

  return (
    window
      .getComputedStyle(container)
      .getPropertyValue('--config-color-mode-is-dark')
      .trim()
      .toLowerCase() === 'true'
  );
};

/**
 * Normalize opaque RGB/sRGB seeds for Airwallex's derived tooltip and label colors.
 * Preserve translucent colors: the hosted widget's support for eight-digit hex
 * is not guaranteed, and discarding alpha would change the Foundation color.
 */
const toHexColor = (color: string): string => {
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(
    color,
  );
  // color-mix() and relative colors can compute to color(srgb ...).
  const srgb =
    /^color\(srgb\s+([-+\d.e]+)\s+([-+\d.e]+)\s+([-+\d.e]+)(?:\s*\/\s*([-+\d.e]+))?\s*\)$/i.exec(
      color,
    );
  const match = rgb ?? srgb;
  if (!match) {
    return color;
  }

  const channels = match.slice(1, 4).map((channel) => Number(channel) * (rgb ? 1 : 255));
  const alpha = match[4] === undefined ? 1 : Number(match[4]);
  if (
    channels.some((channel) => !Number.isFinite(channel) || channel < 0 || channel > 255) ||
    alpha !== 1
  ) {
    return color;
  }

  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
};

/**
 * Resolves `token` in the host's color scheme, normalizing opaque RGB/sRGB to hex.
 *
 * Foundation defines its colors as `light-dark(...)`, and
 * `getPropertyValue` returns custom properties unresolved. Passed through
 * as-is, the iframe evaluates `light-dark()` against its own (light) scheme,
 * so dark mode ends up with light-mode text and surfaces. A probe that
 * re-applies the host's scheme lets the browser pick the right branch.
 * Returns `undefined` when the browser cannot resolve it (e.g. jsdom).
 */
const resolveColorToken = (
  container: Element,
  token: string,
  colorScheme: 'light' | 'dark',
): string | undefined => {
  const probe = document.createElement('span');
  probe.hidden = true;
  probe.style.colorScheme = colorScheme;
  probe.style.color = `var(${token})`;
  container.append(probe);
  const color = window.getComputedStyle(probe).color.trim();
  probe.remove();
  return /^(rgb|#|color\()/i.test(color) ? toHexColor(color) : undefined;
};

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
  const mode = isFoundationDarkMode(container) ? 'dark' : 'light';
  const variables: Payouts.BeneficiaryFormAppearanceVariables = {};

  for (const [seed, token] of SEED_TOKENS) {
    const value = styles.getPropertyValue(token).trim();
    if (value) {
      variables[seed] = resolveColorToken(container, token, mode) ?? toHexColor(value);
    }
  }

  return { mode, variables };
};
