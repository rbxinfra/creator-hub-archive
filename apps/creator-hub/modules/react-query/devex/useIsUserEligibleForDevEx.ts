import { useQuery } from '@tanstack/react-query';
import economyClient from '@modules/clients/economy';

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
  const { data, isFetched } = useQuery({
    queryKey: ['isUserEligibleForDevEx'],
    queryFn: async () => {
      try {
        await economyClient.getDeveloperExchangeInfo();
        return true;
      } catch {
        return false;
      }
    },
  });

  return { isUserEligibleForDevEx: data ?? false, isFetched };
};

export default useIsUserEligibleForDevEx;
