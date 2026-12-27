import { useCallback, useEffect, useRef, useState } from 'react';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { useUserAgreementCheck } from '@modules/user-agreements/components/UserAgreementCheckProvider';
import {
  useGetTaxFormDeliveryPreference,
  useSignElectronicTaxFormDelivery,
} from '../queries/useTaxFormDeliveryPreference';
import { ELECTRONIC_DELIVERY_DISCLOSURE_VERSION } from '../utils/taxFormDeliveryPreference';
import {
  logTaxHubDeliveryConsentError,
  logTaxHubDeliveryConsentSelect,
} from '../utils/taxTelemetry';

// Shared across client-side DevEx and Taxes navigation; a full page reload resets it.
let hasAutoOpened = false;

export const resetTaxFormDeliveryConsentPromptForTesting = () => {
  hasAutoOpened = false;
};

type TaxFormDeliveryConsentDialogOptions = {
  autoOpen?: boolean;
  onAutoOpen?: () => void;
};

const useTaxFormDeliveryConsentDialog = ({
  autoOpen = false,
  onAutoOpen,
}: TaxFormDeliveryConsentDialogOptions = {}) => {
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { isPending: isUserAgreementCheckPending } = useUserAgreementCheck();
  const { data, isPending, isSuccess } = useGetTaxFormDeliveryPreference();
  const {
    mutate: signElectronicDelivery,
    isPending: isSaving,
    isError: hasSaveError,
    reset: resetSave,
  } = useSignElectronicTaxFormDelivery();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [consentAttemptId, setConsentAttemptId] = useState<string | null>(null);
  const isSaveInFlight = useRef(false);
  const hasConsented = data?.mailingPreference === 'MAILING_PREFERENCE_ELECTRONIC_MAIL';
  const hasNoAgreement = data?.mailingPreference === 'MAILING_PREFERENCE_NONE_SELECTED';

  const openDialog = useCallback(() => {
    if (isSaveInFlight.current || isUserAgreementCheckPending) {
      return;
    }
    resetSave();
    setConsentAttemptId(crypto.randomUUID());
    setIsDialogOpen(true);
  }, [isUserAgreementCheckPending, resetSave]);

  const dismissDialog = useCallback(() => {
    if (isSaveInFlight.current) {
      return;
    }
    setIsDialogOpen(false);
    logTaxHubDeliveryConsentSelect(unifiedLogger, {
      disclosureVersion: ELECTRONIC_DELIVERY_DISCLOSURE_VERSION,
      outcome: 'dismissed',
    });
  }, [unifiedLogger]);

  const agreeToElectronicDelivery = useCallback(() => {
    if (isSaveInFlight.current || !consentAttemptId) {
      return;
    }
    isSaveInFlight.current = true;
    signElectronicDelivery(
      { clientIdempotencyKey: consentAttemptId },
      {
        onSuccess: () => {
          setIsDialogOpen(false);
          logTaxHubDeliveryConsentSelect(unifiedLogger, {
            disclosureVersion: ELECTRONIC_DELIVERY_DISCLOSURE_VERSION,
            outcome: 'agreed',
          });
        },
        onError: () => {
          logTaxHubDeliveryConsentError(unifiedLogger, {
            disclosureVersion: ELECTRONIC_DELIVERY_DISCLOSURE_VERSION,
          });
        },
        onSettled: () => {
          isSaveInFlight.current = false;
        },
      },
    );
  }, [consentAttemptId, signElectronicDelivery, unifiedLogger]);

  useEffect(() => {
    // An explicit physical-mail choice keeps the manual opt-in without prompting again.
    if (
      isUserAgreementCheckPending ||
      !autoOpen ||
      !isSuccess ||
      !hasNoAgreement ||
      hasAutoOpened
    ) {
      return;
    }

    hasAutoOpened = true;
    openDialog();
    onAutoOpen?.();
  }, [autoOpen, hasNoAgreement, isSuccess, isUserAgreementCheckPending, onAutoOpen, openDialog]);

  return {
    agreeToElectronicDelivery,
    dismissDialog,
    hasConsented,
    hasSaveError,
    isDialogOpen: isDialogOpen && !isUserAgreementCheckPending,
    isSaving,
    isPreferencePending: isPending,
    openDialog,
  };
};

export default useTaxFormDeliveryConsentDialog;
