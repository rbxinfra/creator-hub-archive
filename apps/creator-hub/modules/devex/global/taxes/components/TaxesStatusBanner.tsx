import type { FunctionComponent } from 'react';
import { Alert, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TaxDocumentationStatusVariant } from '../utils/taxDocumentationStatus';
import TaxTreatyBanner from './TaxTreatyBanner';

const TaxesStatusBanner: FunctionComponent<{
  statusVariant: TaxDocumentationStatusVariant;
  isCertificationExpired: boolean;
  newTaxFormHref: string;
  onNewTaxFormClick: () => void;
  onReplaceForm: () => void;
  /** Drops the new-form actions while account security is off on a verified wallet. */
  isEditLocked?: boolean;
}> = ({
  statusVariant,
  isCertificationExpired,
  newTaxFormHref,
  onNewTaxFormClick,
  onReplaceForm,
  isEditLocked = false,
}) => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const submitMessage = tPendingTranslation(
    'Submit your tax information to apply the correct U.S. tax withholding rate to your earnings.',
    "Banner for users who haven't submited tax info",
    translationKey('Banner.SubmitTaxInfo', TranslationNamespace.TaxDocumentation),
  );
  const failedMessage = tPendingTranslation(
    "We couldn't validate your tax information. Submit new tax form to apply the correct U.S. tax withholding rate to your earnings.",
    "Banner for users who couldn't complete TIN validation",
    translationKey('Banner.TaxFailed', TranslationNamespace.TaxDocumentation),
  );
  const pendingMessage = tPendingTranslation(
    'Your tax information is under review.',
    'Information banner title shown when DevEx tax documentation is under review.',
    translationKey(
      'Taxes.Banner.TaxDocumentation.UnderReviewTitle',
      TranslationNamespace.TaxDocumentation,
    ),
  );
  const submitNewTaxFormLabel = tPendingTranslation(
    'Submit new tax form',
    'Link label for submitting a new tax form after information changes.',
    translationKey('Taxes.Action.SubmitNewTaxForm', TranslationNamespace.TaxDocumentation),
  );

  if (!ready || (statusVariant === 'approved' && !isCertificationExpired)) {
    return null;
  }

  if (
    isCertificationExpired ||
    statusVariant === 'notStarted' ||
    statusVariant === 'curingRequired'
  ) {
    return (
      <Alert severity='Warning' variant='Feedback' hasCloseAffordance={false}>
        {submitMessage}
      </Alert>
    );
  }

  if (statusVariant === 'additionalInfoNeeded') {
    return (
      <TaxTreatyBanner
        action={
          isEditLocked ? null : (
            <Link
              as='button'
              type='button'
              onClick={onReplaceForm}
              size='Medium'
              variant='Standalone'
              underline='always'>
              {submitNewTaxFormLabel}
            </Link>
          )
        }
      />
    );
  }

  if (statusVariant === 'failed') {
    return (
      <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
        <div className='flex flex-col items-start gap-small'>
          <span>{failedMessage}</span>
          {!isEditLocked && (
            <Link
              href={newTaxFormHref}
              onClick={onNewTaxFormClick}
              size='Medium'
              variant='Standalone'
              underline='always'>
              {submitNewTaxFormLabel}
            </Link>
          )}
        </div>
      </Alert>
    );
  }

  if (statusVariant === 'underReview') {
    return (
      <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
        {pendingMessage}
      </Alert>
    );
  }

  return null;
};

export default TaxesStatusBanner;
