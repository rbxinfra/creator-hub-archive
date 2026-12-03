import type { FunctionComponent } from 'react';
import { useState } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useLocalization, useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type ExpeditedFeeRefundAlertProps = {
  /** When the new owner can request a refund of the expedited publishing fee, if known. */
  refundAvailableAt?: Date;
};

const ExpeditedFeeRefundAlert: FunctionComponent<ExpeditedFeeRefundAlertProps> = ({
  refundAvailableAt,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.OwnershipTransfer);
  const { locale } = useLocalization();
  // Captured once so the alert doesn't change while the dialog stays open.
  const [renderedAt] = useState(() => Date.now());

  // The refund date is only worth stating while the refund is not yet available.
  const message =
    refundAvailableAt !== undefined && refundAvailableAt.getTime() > renderedAt
      ? translate('Description.ExpeditedFeeAlertRefundDate', {
          // Matches the date format of the audience reach page that shows the same refund date.
          date: refundAvailableAt.toLocaleDateString(locale ?? 'en-us', {
            timeZone: 'UTC',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
        })
      : translate('Description.ExpeditedFeeAlert');

  return (
    <Alert
      variant='Feedback'
      severity='Info'
      hasCloseAffordance={false}
      className='margin-bottom-large'
      data-testid='expedited-fee-refund-alert'>
      {message}
    </Alert>
  );
};

export default ExpeditedFeeRefundAlert;
