import initializeFeatureFlags from '@modules/feature-flags/initializeFeatureFlags';

let overridesReady: Promise<boolean> | null = null;

/** Enables local flag overrides once and resolves whether the user may use developer tooling. */
export function initFlagOverrides(): Promise<boolean> {
  overridesReady ??= initializeFeatureFlags().enableOverrides(
    process.env.NODE_ENV === 'development'
      ? { mode: 'development' }
      : { mode: 'authorized-only', useDefault: true },
  );
  return overridesReady;
}
