import { useGetDevExInfo } from '@modules/devex/global/queries/useGetDevExInfo';

/**
 * Whether the current user is eligible for DevEx.
 *
 * Eligibility is inferred from whether the Developer Exchange info request
 * succeeds, mirroring the behavior from when this lived inside the clientsettings
 * SettingsProvider as `settings.isUserEligibleForDevEx`. Extracted into its own
 * hook so SettingsProvider only serves clientsettings.
 */
export const useIsUserEligibleForDevEx = (): {
  isUserEligibleForDevEx: boolean;
  isFetched: boolean;
} => {
  // Re-check on every visit. The rail's 5-minute staleTime still reuses this response.
  const { data, isFetched } = useGetDevExInfo({ staleTime: 0 });

  return { isUserEligibleForDevEx: data != null, isFetched };
};

export default useIsUserEligibleForDevEx;
