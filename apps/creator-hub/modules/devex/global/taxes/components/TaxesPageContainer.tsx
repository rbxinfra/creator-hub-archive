import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import WalletSetupDialogs from '@modules/finance/components/setup/WalletSetupDialogs';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useTaxImpression } from '../../telemetry/hooks/useTaxImpression';
import { getTaxStatusForImpression } from '../../telemetry/utils/taxImpressionState';
import { useTaxEditSecurityLock } from '../hooks/useTaxEditSecurityLock';
import { useGetTaxOnboardingStatus } from '../queries/useGetTaxOnboardingStatus';
import {
  isTaxFormDeliveryConsentEligible,
  resolveTaxDocumentationStatusVariant,
} from '../utils/taxDocumentationStatus';
import { getTaxHubNavigationSource, logTaxHubErrorOut } from '../utils/taxTelemetry';
import TaxesErrorState from './TaxesErrorState';
import TaxesLoading from './TaxesLoading';
import TaxesPageContent from './TaxesPage';

const noop = () => undefined;

const TaxesPageContainer: FunctionComponent = () => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { data, isError, isFetching, isLoading, refetch } = useGetTaxOnboardingStatus();
  const securityLock = useTaxEditSecurityLock();
  const { query, isReady: isRouterReady } = useRouter();
  const statusImpressionRef = useRef<string | undefined>(undefined);
  const taxStatus = isError ? 'unavailable' : getTaxStatusForImpression(data?.onboardingStatus);
  const isCertificationExpired = data?.activeCertificationStatus === 'CERTIFICATION_STATUS_EXPIRED';
  const source = getTaxHubNavigationSource(query.source);
  const pageImpressionParameters = useMemo(
    () =>
      !ready || !isRouterReady || isLoading
        ? undefined
        : {
            page_state: isError ? 'error' : 'ready',
            tax_status: taxStatus,
            certification_expired: String(isCertificationExpired),
            source,
          },
    [ready, isRouterReady, isLoading, isError, taxStatus, isCertificationExpired, source],
  );
  useTaxImpression('tax_hub_page_impression', pageImpressionParameters);
  const hasLoggedLoadError = useRef(false);
  const isRetryingLoadError = isError && isFetching;
  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);

  useEffect(() => {
    if (!ready) {
      return;
    }

    if (!isError) {
      hasLoggedLoadError.current = false;
      return;
    }

    if (hasLoggedLoadError.current) {
      return;
    }

    hasLoggedLoadError.current = true;
    logTaxHubErrorOut(unifiedLogger, 'tax_center_load', 'unknown', true);
  }, [isError, ready, unifiedLogger]);

  if (!ready || isLoading || isRetryingLoadError || securityLock.isLoading) {
    return <TaxesLoading />;
  }

  if (isError) {
    const loadErrorMessage = tPendingTranslation(
      'Failed to load tax information. Please refresh the page and try again.',
      'Error shown when the DevEx tax center cannot load tax information.',
      translationKey('Taxes.Error.LoadTaxInformation', TranslationNamespace.TaxDocumentation),
    );
    const tryAgainLabel = tPendingTranslation(
      'Try again',
      'Button label for retrying a failed DevEx tax request.',
      translationKey('Taxes.Action.TryAgain', TranslationNamespace.TaxDocumentation),
    );

    return (
      <TaxesErrorState
        message={loadErrorMessage}
        retryLabel={tryAgainLabel}
        onRetry={handleRetry}
      />
    );
  }

  const statusVariant = resolveTaxDocumentationStatusVariant(data?.onboardingStatus);

  return (
    <>
      <TaxesPageContent
        isCertificationExpired={isCertificationExpired}
        hasTaxProfile={isTaxFormDeliveryConsentEligible(data?.onboardingStatus)}
        lastUpdatedTime={data?.lastUpdatedTime}
        statusVariant={statusVariant}
        statusImpressionRef={statusImpressionRef}
        onTurnOnAccountSecurity={
          securityLock.isLocked ? securityLock.setupFlow.openUnlock : undefined
        }
      />
      {securityLock.hasVerifiedWallet ? (
        <WalletSetupDialogs
          flow={securityLock.setupFlow}
          isTaxReturnReady={false}
          onTaxReturnDismissed={noop}
        />
      ) : null}
    </>
  );
};

export default TaxesPageContainer;
