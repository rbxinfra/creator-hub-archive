import { useFlag } from '@rbx/flags';
import { taxFormDeliveryConsentRolloutPercentage } from '@generated/flags/financialPlatform';
import { useAuthentication } from '@modules/authentication/providers';
import { isUserInTaxFormDeliveryRollout } from '../utils/isUserInTaxFormDeliveryRollout';

export function useTaxFormDeliveryConsentEnabled() {
  const { user, status } = useAuthentication();
  const { ready, value: percentage } = useFlag(taxFormDeliveryConsentRolloutPercentage);

  return ready && status === 'success' && isUserInTaxFormDeliveryRollout(user?.id, percentage);
}
