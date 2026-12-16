import { useFlag } from '@rbx/flags';
import { isAnalyticsDomainQueryMigrationEnabled } from '@generated/flags/creatorAnalytics';

/** Wait for evaluation so the same mount cannot start both transports. */
const useAnalyticsDomainRequestPath = (): 'pending' | 'query' | 'legacy' => {
  const { ready, value } = useFlag(isAnalyticsDomainQueryMigrationEnabled);
  if (!ready) {
    return 'pending';
  }
  return value ? 'query' : 'legacy';
};

export default useAnalyticsDomainRequestPath;
