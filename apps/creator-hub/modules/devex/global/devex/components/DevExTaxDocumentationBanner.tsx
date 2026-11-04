import type { FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import { Alert, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import TaxTreatyBanner from '../../taxes/components/TaxTreatyBanner';
import type { TaxDocumentationBannerVariant } from '../../taxes/utils/taxDocumentationBanner';
import type { TaxDocumentationStatusVariant } from '../../taxes/utils/taxDocumentationStatus';
import {
  logDevExTaxHubEntryClick,
  mapTaxDocumentationStatusToTelemetryStatus,
} from '../../taxes/utils/taxTelemetry';
import { useTaxImpression } from '../../telemetry/hooks/useTaxImpression';
import { getTaxHubRoute } from '../../telemetry/utils/devexTelemetry';

type DevExTaxDocumentationBannerProps = {
  variant: TaxDocumentationBannerVariant;
  statusVariant?: TaxDocumentationStatusVariant;
  surface?: 'devex' | 'cash_out';
  cashOutAttemptId?: string;
};

const DevExTaxDocumentationBanner: FunctionComponent<DevExTaxDocumentationBannerProps> = ({
  variant,
  statusVariant = 'notStarted',
  surface = 'devex',
  cashOutAttemptId,
}) => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const taxStatus = mapTaxDocumentationStatusToTelemetryStatus(statusVariant);
  const impressionParameters = useMemo(
    () => (ready ? { surface, variant, tax_status: taxStatus } : undefined),
    [ready, surface, variant, taxStatus],
  );
  useTaxImpression('devex_tax_banner_impression', impressionParameters);
  const taxesRoute = getTaxHubRoute(surface === 'cash_out' ? 'cash_out_banner' : 'devex_banner');
  const logViewClick = useCallback(() => {
    logDevExTaxHubEntryClick(unifiedLogger, {
      action: 'view',
      taxStatus,
      surface,
      bannerVariant: variant,
      cashOutAttemptId,
    });
  }, [taxStatus, unifiedLogger, surface, variant, cashOutAttemptId]);

  const actionRequiredMessage = tPendingTranslation(
    'Submit your tax information to apply the correct U.S. tax withholding rate to your earnings.',
    "Banner for users who haven't submited tax info",
    translationKey('Banner.SubmitTaxInfo', TranslationNamespace.TaxDocumentation),
  );
  const underReviewMessage = tPendingTranslation(
    "Your tax information is under review. This may take several days. You can cash out once it's validated.",
    'Banner showing information is pending',
    translationKey('Banner.Tax.Pending', TranslationNamespace.DevEx),
  );
  const failedMessage = tPendingTranslation(
    "We couldn't validate your tax information. Update it to apply the correct U.S. tax withholding rate to your earnings.",
    'Failed tax information display',
    translationKey('Banner.Tax.Failed', TranslationNamespace.DevEx),
  );
  const viewTaxProfileLabel = tPendingTranslation(
    'View tax profile',
    'Text link for users to submit tax info',
    translationKey('Banner.Action.ViewTaxProfile', TranslationNamespace.DevEx),
  );

  if (!ready) {
    return null;
  }

  if (variant === 'treatyEligible') {
    return (
      <TaxTreatyBanner
        cashoutLayout
        action={
          <Link
            href={taxesRoute}
            onClick={logViewClick}
            size='Medium'
            variant='Standalone'
            underline='always'>
            {viewTaxProfileLabel}
          </Link>
        }
      />
    );
  }

  const message = {
    actionRequired: actionRequiredMessage,
    curingRequired: actionRequiredMessage,
    underReview: underReviewMessage,
    failed: failedMessage,
  }[variant];
  return (
    <Alert
      severity={variant === 'underReview' ? 'Info' : variant === 'failed' ? 'Error' : 'Warning'}
      variant='Feedback'
      hasCloseAffordance={false}
      primaryActionLabel={viewTaxProfileLabel}
      primaryActionHref={taxesRoute}
      onPrimaryAction={logViewClick}>
      {message}
    </Alert>
  );
};

export default DevExTaxDocumentationBanner;
