import { useFlag } from '@rbx/flags';
import { showDevExWithholdingAmount } from '@generated/flags/financialPlatform';
import { useAuthentication } from '@modules/authentication/providers';
import { isUserInDevexWithholdingRollout } from '../utils/isUserInDevexWithholdingRollout';

export function useDevexWithholdingEnabled() {
  const { user } = useAuthentication();
  const { ready, value: percentage } = useFlag(showDevExWithholdingAmount);

  return (
    process.env.buildTarget === 'global' &&
    ready &&
    isUserInDevexWithholdingRollout(user?.id, percentage)
  );
}
