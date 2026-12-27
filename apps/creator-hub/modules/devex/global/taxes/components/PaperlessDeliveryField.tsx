import type { FunctionComponent, ReactNode } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useTaxFormDeliveryConsentDialog from '../hooks/useTaxFormDeliveryConsentDialog';
import { useTaxFormDeliveryConsentEnabled } from '../hooks/useTaxFormDeliveryConsentEnabled';
import TaxFormDeliveryConsentDialog from './TaxFormDeliveryConsentDialog';

type PaperlessDeliveryFieldProps = {
  hasTaxProfile: boolean;
};

const PaperlessDeliveryRow: FunctionComponent = () => {
  const { tPendingHtmlTranslation, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    agreeToElectronicDelivery,
    dismissDialog,
    hasConsented,
    hasSaveError,
    isDialogOpen,
    isSaving,
    isPreferencePending,
    openDialog,
  } = useTaxFormDeliveryConsentDialog();

  const title = tPendingTranslation(
    'Paperless delivery',
    'Title of the electronic delivery modal',
    translationKey(
      'Agreement.ElectronicDelivery.PaperlessDelivery',
      TranslationNamespace.TaxDocumentation,
    ),
  );
  const disclosurePrompt = tPendingHtmlTranslation(
    'Review the {aStart}Electronic Delivery Disclosure{aEnd} to consent to electronic delivery of your tax forms',
    'Button to open the model on the taxes page in order to open the modal manually.',
    translationKey(
      'Agreement.ElectronicDelivery.ReviewDeliveryDisclosure',
      TranslationNamespace.TaxDocumentation,
    ),
    [
      {
        opening: 'aStart',
        closing: 'aEnd',
        content(chunks: ReactNode) {
          return <span className='content-link'>{chunks}</span>;
        },
      },
    ],
  );

  const enabledLabel = tPendingTranslation(
    'Enabled',
    'Shows when a user has signed the electronic delivery agreement.',
    translationKey('Agreement.ElectronicDelivery.Enabled', TranslationNamespace.TaxDocumentation),
  );

  // Wait for the initial preference read so signed creators do not see a flash of the prompt.
  if (isPreferencePending) {
    return null;
  }

  // Consent is withdrawn through Roblox Support, so the signed row is read-only.
  if (hasConsented) {
    return (
      <div
        className='flex items-center gap-medium stroke-standard stroke-default radius-medium padding-x-xlarge padding-y-large'
        data-testid='taxes-page-paperless-delivery'>
        <span className='fill text-title-medium content-emphasis'>{title}</span>
        <span className='shrink-0 text-body-medium content-default'>{enabledLabel}</span>
      </div>
    );
  }

  return (
    <div
      className='stroke-standard stroke-default radius-medium'
      data-testid='taxes-page-paperless-delivery'>
      {/* oxlint-disable-next-line react/forbid-elements -- Foundation's ListItem is the matching row control, but its description slot only takes a plain string and this row needs the linked disclosure phrase. */}
      <button
        type='button'
        className='width-full flex items-center gap-medium bg-none stroke-none radius-medium padding-x-xlarge padding-y-large text-align-x-start cursor-pointer focus-visible:outline-focus'
        onClick={openDialog}>
        <div className='flex flex-col fill gap-xxsmall'>
          <span className='text-title-medium content-emphasis'>{title}</span>
          <span className='text-body-medium content-default'>{disclosurePrompt}</span>
        </div>
        <Icon
          name='icon-regular-pencil-square'
          size='Medium'
          className='shrink-0 content-default'
        />
      </button>
      <TaxFormDeliveryConsentDialog
        isOpen={isDialogOpen}
        isSaving={isSaving}
        hasSaveError={hasSaveError}
        onAgree={agreeToElectronicDelivery}
        onDismiss={dismissDialog}
      />
    </div>
  );
};

// Keep the query and telemetry unmounted while the feature is disabled or the creator has no
// validated tax form, since there are no forms to deliver yet.
const PaperlessDeliveryField: FunctionComponent<PaperlessDeliveryFieldProps> = ({
  hasTaxProfile,
}) => {
  const isConsentEnabled = useTaxFormDeliveryConsentEnabled();

  if (!isConsentEnabled || !hasTaxProfile) {
    return null;
  }

  return <PaperlessDeliveryRow />;
};

export default PaperlessDeliveryField;
