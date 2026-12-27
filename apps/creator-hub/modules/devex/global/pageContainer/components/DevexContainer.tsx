import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { HubMeta, buildBreadcrumb, buildTitle } from '@rbx/creator-hub-history';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import behaviorInterventionClient from '@modules/clients/behaviorIntervention';
import type { DevexRequest } from '@modules/clients/billing';
import billingClient from '@modules/clients/billing';
import type { GetDevExInfoResponse } from '@modules/clients/economy';
import economyClient from '@modules/clients/economy';
import type { DevExInterventionDetail } from '@modules/clients/userModerationTypes';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import { toastDurationTime } from '@modules/miscellaneous/common';
import { PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CashoutForm from '../../cashOut/components/Form';
import {
  type CashOutValidationErrors,
  getCashOutFailureReason,
  getCashOutValidationParameters,
} from '../../cashOut/utils/cashOutTelemetry';
import DevexLanding from '../../devex/components/Devex';
import DevExModerationDialogs from '../../devex/components/DevExModerationDialogs';
import { useDevexEligibility } from '../../devex/hooks/useDevexEligibility';
import {
  applyAtRiskNudgeAcknowledged,
  isCashOutBlockedBySuspension,
} from '../../devex/utils/devexEligibility';
import AutomaticTaxFormDeliveryConsentDialog from '../../taxes/components/AutomaticTaxFormDeliveryConsentDialog';
import { useTaxDocumentationAccess } from '../../taxes/hooks/useTaxDocumentationAccess';
import { useTaxFormDeliveryConsentEnabled } from '../../taxes/hooks/useTaxFormDeliveryConsentEnabled';
import { useGetTaxOnboardingStatus } from '../../taxes/queries/useGetTaxOnboardingStatus';
import { isTaxFormDeliveryConsentEligible } from '../../taxes/utils/taxDocumentationStatus';
import { useDevexTaxImpressionState } from '../../telemetry/hooks/useDevexTaxImpressionState';
import { useTaxImpression } from '../../telemetry/hooks/useTaxImpression';
import {
  type DevexCashOutAttempt,
  logDevexCashOutStep,
} from '../../telemetry/utils/devexTelemetry';
import { getDevexEligibilityForImpression } from '../../telemetry/utils/taxImpressionState';

/** Delay before a second economy refetch so AMP suspension flags can propagate. */
const MODERATION_REFETCH_PROPAGATION_DELAY_MS = 750;

const DevexContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const { reload: reloadPage } = useRouter();

  const [cashOutAttempt, setCashOutAttempt] = useState<DevexCashOutAttempt>();
  const showCashoutForm = cashOutAttempt !== undefined;
  const actionImpressionRef = useRef<string | undefined>(undefined);
  const { unifiedLogger } = useUnifiedLoggerProvider();

  const { user } = useAuthentication();
  const { state: devexEligibility } = useDevexEligibility();
  const [userRobux, setUserRobux] = useState<number>();
  const [cashoutInfo, setCashoutInfo] = useState<GetDevExInfoResponse | undefined>();
  const [errorLoading, setErrorLoading] = useState<boolean>(false);
  const [cashoutSuccess, setCashoutSuccess] = useState<boolean>(false);
  // This survives the loading render after cash-out, which remounts the dialog below.
  const [hasAutoOpenedTaxConsent, setHasAutoOpenedTaxConsent] = useState(false);
  const onTaxConsentAutoOpen = useCallback(() => setHasAutoOpenedTaxConsent(true), []);
  const [pageLoadIntervention, setPageLoadIntervention] = useState<
    DevExInterventionDetail | null | undefined
  >(undefined);

  const { enqueue: addSnackbar } = useSnackbar();

  const { translate, ready } = useTranslation();

  const { canAccessTaxDocumentation } = useTaxDocumentationAccess();
  const isConsentEnabled = useTaxFormDeliveryConsentEnabled();
  const { data: taxOnboardingStatus } = useGetTaxOnboardingStatus({
    enabled: canAccessTaxDocumentation && isConsentEnabled,
  });
  const taxImpressionState = useDevexTaxImpressionState();
  const pageImpressionParameters = useMemo<Record<string, string> | undefined>(() => {
    if (!ready) {
      return undefined;
    }
    if (errorLoading || (!devexEligibility.isLoading && devexEligibility.isUnavailable)) {
      return { page_state: 'error' };
    }
    if (!cashoutInfo || devexEligibility.isLoading || !taxImpressionState) {
      return undefined;
    }
    return {
      page_state: 'ready',
      ...taxImpressionState,
      ...getDevexEligibilityForImpression(devexEligibility, cashoutInfo),
    };
  }, [ready, errorLoading, devexEligibility, cashoutInfo, taxImpressionState]);
  useTaxImpression('devex_page_impression', pageImpressionParameters);

  const submitCashoutRequest = async (request: DevexRequest) => {
    unifiedLoggerClient.logClickEvent({ eventName: 'clickSubmitCashoutRequest' });
    const submissionId = crypto.randomUUID();
    logDevexCashOutStep(unifiedLogger, cashOutAttempt, {
      step: 'submit_attempted',
      submission_id: submissionId,
    });
    const startedAt = performance.now();
    try {
      await billingClient.DevexAPI.v1DeveloperExchangeRequestPost(request);
    } catch (error) {
      const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
      logDevexCashOutStep(unifiedLogger, cashOutAttempt, {
        step: 'submit_failed',
        submission_id: submissionId,
        duration_ms: String(durationMs),
        failure_reason: await getCashOutFailureReason(error),
      });
      throw error;
    }
    logDevexCashOutStep(unifiedLogger, cashOutAttempt, {
      step: 'submit_succeeded',
      submission_id: submissionId,
      duration_ms: String(Math.max(0, Math.round(performance.now() - startedAt))),
    });

    setCashOutAttempt(undefined);
    setCashoutInfo(undefined);
    setPageLoadIntervention(undefined);
    setCashoutSuccess(true);
  };

  const onCashoutClick = () => {
    if (
      devexEligibility.isLoading ||
      !devexEligibility.isCashOutAllowed ||
      (cashoutInfo && isCashOutBlockedBySuspension(cashoutInfo))
    ) {
      return;
    }
    unifiedLoggerClient.logClickEvent({ eventName: 'clickCashoutBox' });
    const attempt = {
      id: crypto.randomUUID(),
      context: {
        ...(taxImpressionState ?? { tax_status: 'loading' }),
        ...(cashoutInfo ? getDevexEligibilityForImpression(devexEligibility, cashoutInfo) : {}),
      },
    };
    logDevexCashOutStep(unifiedLogger, attempt, { step: 'started' });
    setCashOutAttempt(attempt);
  };

  const onCancelCashout = () => {
    logDevexCashOutStep(unifiedLogger, cashOutAttempt, { step: 'cancelled' });
    setCashOutAttempt(undefined);
  };

  const onValidationFailed = (errors: CashOutValidationErrors) => {
    logDevexCashOutStep(unifiedLogger, cashOutAttempt, {
      step: 'validation_failed',
      ...getCashOutValidationParameters(errors),
    });
  };

  const fetchCashoutInfoSnapshot = useCallback(async (): Promise<
    GetDevExInfoResponse | undefined
  > => {
    if (!user?.id) {
      return undefined;
    }

    try {
      return await economyClient.getDeveloperExchangeInfo(true);
    } catch {
      return undefined;
    }
  }, [user?.id]);

  const onModerationDismissed = useCallback(
    async (context: 'at-risk' | 'suspension') => {
      if (context === 'at-risk') {
        setCashoutInfo((current) => (current ? applyAtRiskNudgeAcknowledged(current) : current));
      }

      let info = await fetchCashoutInfoSnapshot();

      if (context === 'at-risk') {
        if (info?.isAtRiskOfSuspension === true) {
          await new Promise((resolve) => {
            setTimeout(resolve, MODERATION_REFETCH_PROPAGATION_DELAY_MS);
          });
          info = await fetchCashoutInfoSnapshot();
        }

        // Reconcile once AMP clears at-risk; keep optimistic state if economy is still stale.
        if (info && info.isAtRiskOfSuspension !== true) {
          setCashoutInfo(info);
        }
        return;
      }

      if (info) {
        setCashoutInfo(info);
      }
    },
    [fetchCashoutInfoSnapshot],
  );

  useEffect(() => {
    if (!user?.id || cashoutInfo) {
      return undefined;
    }

    let isActive = true;

    void behaviorInterventionClient
      .getDevExIntervention()
      .then((intervention) => {
        if (!isActive) {
          return;
        }
        setPageLoadIntervention(intervention);
      })
      .catch(() => {
        if (!isActive) {
          return;
        }
        setPageLoadIntervention(null);
      });

    void (async () => {
      try {
        const [{ robux }, info] = await Promise.all([
          economyClient.getUserCurrency(user.id),
          economyClient.getDeveloperExchangeInfo(true),
        ]);

        if (!isActive) {
          return;
        }

        setUserRobux(robux);
        setCashoutInfo(info);
      } catch {
        if (!isActive) {
          return;
        }

        setErrorLoading(true);
        setPageLoadIntervention(null);
      }
    })();

    return () => {
      isActive = false;
    };
  }, [user, cashoutInfo]);

  useEffect(() => {
    if (cashoutSuccess && !!cashoutInfo && ready) {
      addSnackbar({
        message: translate('Message.RequestSubmitted'),
        autoHide: true,
        autoHideDuration: toastDurationTime,
      });
    }
  }, [cashoutSuccess, ready, cashoutInfo, addSnackbar, translate]);

  if (errorLoading || (!devexEligibility.isLoading && devexEligibility.isUnavailable)) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={reloadPage}
      />
    );
  }

  if (!cashoutInfo || !ready || devexEligibility.isLoading) {
    return <PageLoading />;
  }

  return (
    <>
      <HubMeta
        title={buildTitle(translate('Heading.DevEx'))}
        breadcrumb={buildBreadcrumb(translate('Heading.Finances'), translate('Heading.DevEx'))}
      />
      <DevExModerationDialogs
        cashoutInfo={cashoutInfo}
        onModerationDismissed={onModerationDismissed}
        pageLoadIntervention={pageLoadIntervention}
        isPageLoadInterventionReady={pageLoadIntervention !== undefined || Boolean(cashoutInfo)}>
        <AutomaticTaxFormDeliveryConsentDialog
          hasTaxProfile={isTaxFormDeliveryConsentEligible(taxOnboardingStatus?.onboardingStatus)}
          autoOpen={!showCashoutForm && !hasAutoOpenedTaxConsent}
          onAutoOpen={onTaxConsentAutoOpen}
        />
      </DevExModerationDialogs>
      {showCashoutForm && devexEligibility.isCashOutAllowed ? (
        <CashoutForm
          cashoutInfo={cashoutInfo}
          cashOutAttemptId={cashOutAttempt.id}
          submitRequest={submitCashoutRequest}
          onCancelCashout={onCancelCashout}
          onValidationFailed={onValidationFailed}
        />
      ) : (
        <DevexLanding
          cashoutInfo={cashoutInfo}
          userRobux={userRobux}
          onCashoutClick={onCashoutClick}
          devexEligibility={devexEligibility}
          taxStatus={taxImpressionState?.tax_status ?? 'loading'}
          actionImpressionRef={actionImpressionRef}
        />
      )}
    </>
  );
};

export default withTranslation(DevexContainer, [
  TranslationNamespace.Controls,
  TranslationNamespace.DevEx,
  TranslationNamespace.Error,
  TranslationNamespace.Navigation,
  TranslationNamespace.TaxDocumentation,
]);
