import type { FunctionComponent } from 'react';
import type { AgreementStatus, RevenueTargetResponse } from '@rbx/client-content-licensing-api/v1';
import { Alert, Link, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../../utils/logger';
import type {
  AgreementRevenueTargetAnalyticsContext,
  AgreementRevenueTargetsAudience,
  AgreementRevenueTargetsDisplayState,
} from '../utils/revenueTargetAnalytics';
import { getAgreementStatusAnalyticsValue } from '../utils/revenueTargetAnalytics';
import RevenueTargetGrid from './RevenueTargetGrid';

interface InGameAgreementRevenueTargetsContentProps {
  agreementStatus?: AgreementStatus;
  analyticsContext: AgreementRevenueTargetAnalyticsContext;
  audience: AgreementRevenueTargetsAudience;
  developerProducts: RevenueTargetResponse[];
  displayState: AgreementRevenueTargetsDisplayState;
  gamePasses: RevenueTargetResponse[];
  showMonetizationLinks: boolean;
  universeId?: number;
}

const InGameAgreementRevenueTargetsContent: FunctionComponent<
  InGameAgreementRevenueTargetsContentProps
> = ({
  agreementStatus,
  analyticsContext,
  audience,
  developerProducts,
  displayState,
  gamePasses,
  showMonetizationLinks,
  universeId,
}) => {
  const { translate } = useTranslation();
  const { logEvent } = useLicenseManagerLogger();
  const agreementStatusAnalyticsValue = getAgreementStatusAnalyticsValue(agreementStatus);

  if (displayState === 'loading') {
    return (
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          variant='Indeterminate'
          ariaLabel={translate('Label.Loading')}
          size='Medium'
        />
      </div>
    );
  }

  if (displayState === 'error') {
    return (
      <Alert
        className='self-start !width-fit max-width-full'
        severity='Error'
        variant='Feedback'
        hasCloseAffordance={false}>
        {translate('Error.LoadingData')}
      </Alert>
    );
  }

  const validUniverseId =
    universeId !== undefined && Number.isFinite(universeId) && universeId > 0
      ? universeId
      : undefined;
  const developerProductsHref =
    showMonetizationLinks && validUniverseId !== undefined
      ? dashboard.getMonetizationDeveloperProductsUrl(validUniverseId)
      : undefined;
  const gamePassesHref =
    showMonetizationLinks && validUniverseId !== undefined
      ? dashboard.getMonetizationPassesUrl(validUniverseId)
      : undefined;

  const renderHeading = (
    label: string,
    href: string | undefined,
    targetType: 'developerProduct' | 'gamePass',
  ) =>
    href ? (
      <Link
        href={href}
        onClick={() =>
          logEvent(LicenseManagerClickEvent.AgreementRevenueTargetManagementLinkClickEvent, {
            agreementStatus: agreementStatusAnalyticsValue,
            audience,
            feature: 'inGameSalesLicensing',
            featureFlagEnabled: true,
            targetType,
          })
        }
        target='_blank'
        rel='noopener noreferrer'
        isExternal
        color='Standard'
        underline='none'>
        <Typography variant='h6'>{label}</Typography>
      </Link>
    ) : (
      <Typography variant='h6'>{label}</Typography>
    );

  return (
    <>
      {developerProducts.length > 0 && (
        <section className='flex flex-col gap-medium'>
          <span className='[display:contents]'>
            {renderHeading(
              translate('Label.DeveloperProducts'),
              developerProductsHref,
              'developerProduct',
            )}
          </span>
          <RevenueTargetGrid
            analyticsContext={analyticsContext}
            revenueTargets={developerProducts}
            targetType='developerProduct'
            universeId={universeId}
          />
        </section>
      )}

      {gamePasses.length > 0 && (
        <section className='flex flex-col gap-medium'>
          <span className='[display:contents]'>
            {renderHeading(translate('Label.GamePasses'), gamePassesHref, 'gamePass')}
          </span>
          <RevenueTargetGrid
            analyticsContext={analyticsContext}
            revenueTargets={gamePasses}
            targetType='gamePass'
            universeId={universeId}
          />
        </section>
      )}
    </>
  );
};

export default InGameAgreementRevenueTargetsContent;
