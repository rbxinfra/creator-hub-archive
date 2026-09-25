import { useCallback, useEffect, useRef, useState } from 'react';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import {
  useGetTaxFormDeliveryPreference,
  useSignElectronicTaxFormDelivery,
} from '../queries/useTaxFormDeliveryPreference';
import { ELECTRONIC_DELIVERY_DISCLOSURE_VERSION } from '../utils/taxFormDeliveryPreference';
import {
  logTaxHubDeliveryConsentError,
  logTaxHubDeliveryConsentPrompt,
  logTaxHubDeliveryConsentSelect,
} from '../utils/taxTelemetry';

type TaxFormDeliveryConsentDialogOptions = {
  autoOpen?: boolean;
  onAutoOpen?: () => void;
};

const useTaxFormDeliveryConsentDialog = ({
  autoOpen = false,
  onAutoOpen,
}: TaxFormDeliveryConsentDialogOptions = {}) => {
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { data, isPending, isSuccess } = useGetTaxFormDeliveryPreference();
  const {
    mutate: signElectronicDelivery,
    isPending: isSaving,
    isError: hasSaveError,
    reset: resetSave,
  } = useSignElectronicTaxFormDelivery();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [consentAttemptId, setConsentAttemptId] = useState<string | null>(null);
  const hasAutoOpened = useRef(false);
  const isSaveInFlight = useRef(false);
  const hasConsented = data?.mailingPreference === 'MAILING_PREFERENCE_ELECTRONIC_MAIL';

  const openDialog = useCallback(() => {
    if (isSaveInFlight.current) {
      return;
    }
    resetSave();
    setConsentAttemptId(crypto.randomUUID());
    setIsDialogOpen(true);
    logTaxHubDeliveryConsentPrompt(unifiedLogger, {
      disclosureVersion: ELECTRONIC_DELIVERY_DISCLOSURE_VERSION,
    });
  }, [resetSave, unifiedLogger]);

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
    if (!autoOpen || !isSuccess || hasConsented || hasAutoOpened.current) {
      return;
    }

    hasAutoOpened.current = true;
    openDialog();
    onAutoOpen?.();
  }, [autoOpen, hasConsented, isSuccess, onAutoOpen, openDialog]);

  return {
    agreeToElectronicDelivery,
    dismissDialog,
    hasConsented,
    hasSaveError,
    isDialogOpen,
    isSaving,
    isPreferencePending: isPending,
    openDialog,
  };
};

export default useTaxFormDeliveryConsentDialog;
