import type { FunctionComponent, ReactNode } from 'react';
import React, { useState } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useVerificationMetadata from '../../verification/hooks/useVerificationMetadata';
import {
  hasPremiumSubscription,
  isUserAgeVerified,
} from '../../verification/hooks/VerificationMetadataContext';

export interface GenericVerificationAlertProps {
  alertTitle: string | undefined;
  alertDescription: string | ReactNode | undefined;
  severity: 'info' | 'warning' | 'error';
  externalLink: string | undefined;
  linkLabel: string | undefined;
  allowCloseDialog: boolean;
}

const SEVERITY_MAP = {
  info: 'Info',
  warning: 'Warning',
  error: 'Error',
} as const;

const GenericVerificationAlert: FunctionComponent<
  React.PropsWithChildren<GenericVerificationAlertProps>
> = ({ alertTitle, alertDescription, severity, externalLink, linkLabel, allowCloseDialog }) => {
  const { translate } = useTranslation();
  const [showAlert, setShowAlert] = useState<boolean>(true);

  if (!showAlert) {
    return null;
  }

  const closeProps = allowCloseDialog
    ? {
        hasCloseAffordance: true as const,
        closeLabel: translate('Action.Close'),
        onDismiss: () => setShowAlert(false),
      }
    : { hasCloseAffordance: false as const };

  return (
    <Alert
      variant='Feedback'
      severity={SEVERITY_MAP[severity]}
      className='width-full'
      primaryActionLabel={linkLabel}
      primaryActionHref={externalLink}
      {...closeProps}>
      <div className='flex flex-col gap-xsmall'>
        <span className='text-label-medium content-emphasis'>{alertTitle}</span>
        {alertDescription != null && (
          <span className='text-body-medium text-truncate-split content-default width-full'>
            {alertDescription}
          </span>
        )}
      </div>
    </Alert>
  );
};

function VerificationAlert() {
  const verificationMetadata = useVerificationMetadata();
  const hasPremium = hasPremiumSubscription(verificationMetadata);
  const isIdVerified = isUserAgeVerified(verificationMetadata);
  const { translate } = useTranslation();

  const verifyAccountHref = `https://www.${process.env.robloxSiteDomain}/my/account#!/info`;
  const subscriptionHref = `https://${process.env.robloxSiteDomain}/plus`;

  if (hasPremium && isIdVerified) {
    return null;
  }

  return (
    <div className='margin-bottom-[32px]'>
      <div>
        {!hasPremium && !isIdVerified ? (
          <GenericVerificationAlert
            alertTitle={translate('Heading.IdVerificationBlackbirdRequired')}
            alertDescription={translate('Description.IdVerificationBlackbirdUnified')}
            severity='info'
            externalLink={verifyAccountHref}
            linkLabel={translate('Label.VerifyId')}
            allowCloseDialog={false}
          />
        ) : (
          <div>
            {!isIdVerified ? (
              <GenericVerificationAlert
                alertTitle={translate('Heading.IdVerificationRequired')}
                alertDescription={translate('Description.IdVerificationUnified')}
                severity='info'
                externalLink={verifyAccountHref}
                linkLabel={translate('Label.VerifyId')}
                allowCloseDialog={false}
              />
            ) : (
              !hasPremium && (
                <GenericVerificationAlert
                  alertTitle={translate('Heading.BlackbirdRequired')}
                  alertDescription={translate('Description.BlackbirdRequired')}
                  severity='info'
                  externalLink={subscriptionHref}
                  linkLabel={translate('Label.GetBlackbird')}
                  allowCloseDialog={false}
                />
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default VerificationAlert;
