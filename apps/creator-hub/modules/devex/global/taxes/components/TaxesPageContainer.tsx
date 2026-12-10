import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { getWalletTaxReturn } from '@modules/creator-wallets/consts/walletSetupNavigation';
import WalletSetupDialogs from '@modules/finance/components/setup/WalletSetupDialogs';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useTaxImpression } from '../../telemetry/hooks/useTaxImpression';
import { getTaxStatusForImpression } from '../../telemetry/utils/taxImpressionState';
import { useTaxWalletState } from '../hooks/useTaxWalletState';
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
  const walletState = useTaxWalletState();
  const {
    query: { data, isLoadingError, isFetching, isLoading, refetch },
    status: displayedStatus,
  } = walletState.tax;
  const isPageLoading = isLoading || walletState.isLoading;
  const { query, isReady: isRouterReady } = useRouter();
  const statusImpressionRef = useRef<string | undefined>(undefined);
  const taxStatus = isLoadingError ? 'unavailable' : getTaxStatusForImpression(displayedStatus);
  const isCertificationExpired = data?.activeCertificationStatus === 'CERTIFICATION_STATUS_EXPIRED';
  const source = getTaxHubNavigationSource(query.source);
  const pageImpressionParameters = useMemo(
    () =>
      !ready || !isRouterReady || isPageLoading
        ? undefined
        : {
            page_state: isLoadingError ? 'error' : 'ready',
            tax_status: taxStatus,
            certification_expired: String(isCertificationExpired),
            source,
          },
    [
      ready,
      isRouterReady,
      isPageLoading,
      isLoadingError,
      taxStatus,
      isCertificationExpired,
      source,
    ],
  );
  useTaxImpression('tax_hub_page_impression', pageImpressionParameters);
  const hasLoggedLoadError = useRef(false);
  const isRetryingLoadError = isLoadingError && isFetching;
  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);

  useEffect(() => {
    if (!ready) {
      return;
    }

    if (!isLoadingError) {
      hasLoggedLoadError.current = false;
      return;
    }

    if (hasLoggedLoadError.current) {
      return;
    }

    hasLoggedLoadError.current = true;
    logTaxHubErrorOut(unifiedLogger, 'tax_center_load', 'unknown', true);
  }, [isLoadingError, ready, unifiedLogger]);

  if (!ready || isPageLoading || isRetryingLoadError) {
    return <TaxesLoading />;
  }

  if (isLoadingError) {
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

  const statusVariant = resolveTaxDocumentationStatusVariant(displayedStatus);

  return (
    <>
      <TaxesPageContent
        walletReturn={getWalletTaxReturn(query)}
        resubmissionMode={walletState.tax.resubmissionMode}
        isCertificationExpired={isCertificationExpired}
        hasTaxProfile={isTaxFormDeliveryConsentEligible(data?.onboardingStatus)}
        lastUpdatedTime={data?.lastUpdatedTime}
        statusVariant={statusVariant}
        statusImpressionRef={statusImpressionRef}
        onTurnOnAccountSecurity={
          walletState.isLocked ? walletState.setupFlow.openUnlock : undefined
        }
      />
      {walletState.hasVerifiedWallet ? (
        <WalletSetupDialogs
          flow={walletState.setupFlow}
          isTaxReturnReady={false}
          onTaxReturnDismissed={noop}
        />
      ) : null}
    </>
  );
};

export default TaxesPageContainer;
