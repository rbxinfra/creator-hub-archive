import type { FunctionComponent } from 'react';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { withTranslation } from '@rbx/intl';
import billingClient, { LuobuDevexEligibilityEnum as Eligibility } from '@modules/clients/billing';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CashOutForm from './CashOutForm';
import RequestConfirmation from './RequestConfirmation';

const CashOut: FunctionComponent<React.PropsWithChildren> = () => {
  const router = useRouter();

  useEffect(() => {
    let isActive = true;
    const fetchData = async () => {
      try {
        const eligibilityResponse =
          await billingClient.LuobuDevexAPI.v1LuobuDeveloperExchangeEligibilityGet();
        if (isActive && eligibilityResponse.eligibility !== Eligibility.Eligible) {
          void router.push('/dashboard/devex');
        }
      } catch {
        if (isActive) {
          void router.push('/dashboard/devex');
        }
      }
    };

    void fetchData();
    return () => {
      isActive = false;
    };
  }, [router]);

  const [submitSuccess, setSubmitState] = useState(false);

  const setSubmitSuccess = () => {
    setSubmitState(true);
  };

  return submitSuccess ? (
    <RequestConfirmation />
  ) : (
    <CashOutForm onSubmitSuccess={setSubmitSuccess} />
  );
};

export default withTranslation(CashOut, [TranslationNamespace.DevEx]);
