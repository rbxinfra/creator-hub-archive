import type { FunctionComponent } from 'react';
import { useFlag } from '@rbx/flags';
import { isTaxFormDeliveryConsentEnabled } from '@generated/flags/financialPlatform';
import useTaxFormDeliveryConsentDialog from '../hooks/useTaxFormDeliveryConsentDialog';
import TaxFormDeliveryConsentDialog from './TaxFormDeliveryConsentDialog';

type AutomaticTaxFormDeliveryConsentDialogProps = {
  hasTaxProfile: boolean;
  autoOpen?: boolean;
  onAutoOpen?: () => void;
};

const AutomaticTaxFormDeliveryConsentDialogContent: FunctionComponent<
  Pick<AutomaticTaxFormDeliveryConsentDialogProps, 'autoOpen' | 'onAutoOpen'>
> = ({ autoOpen, onAutoOpen }) => {
  const { agreeToElectronicDelivery, dismissDialog, hasSaveError, isDialogOpen, isSaving } =
    useTaxFormDeliveryConsentDialog({ autoOpen, onAutoOpen });

  return (
    <TaxFormDeliveryConsentDialog
      isOpen={isDialogOpen}
      isSaving={isSaving}
      hasSaveError={hasSaveError}
      onAgree={agreeToElectronicDelivery}
      onDismiss={dismissDialog}
    />
  );
};

const AutomaticTaxFormDeliveryConsentDialog: FunctionComponent<
  AutomaticTaxFormDeliveryConsentDialogProps
> = ({ hasTaxProfile, autoOpen = true, onAutoOpen }) => {
  const { ready, value } = useFlag(isTaxFormDeliveryConsentEnabled);

  if (!ready || !value || !hasTaxProfile) {
    return null;
  }

  return (
    <AutomaticTaxFormDeliveryConsentDialogContent autoOpen={autoOpen} onAutoOpen={onAutoOpen} />
  );
};

export default AutomaticTaxFormDeliveryConsentDialog;
