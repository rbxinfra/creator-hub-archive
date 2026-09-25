import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TCheckboxCheckState } from '@rbx/foundation-ui';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Divider,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ELECTRONIC_DELIVERY_DISCLOSURE_VERSION } from '../utils/taxFormDeliveryPreference';
import { logTaxHubDeliveryConsentPrompt } from '../utils/taxTelemetry';

export type TaxFormDeliveryConsentDialogProps = {
  isOpen: boolean;
  isSaving?: boolean;
  hasSaveError?: boolean;
  onAgree: () => void;
  onDismiss: () => void;
};

const TaxFormDeliveryConsentDialog: FunctionComponent<TaxFormDeliveryConsentDialogProps> = ({
  isOpen,
  isSaving = false,
  hasSaveError = false,
  onAgree,
  onDismiss,
}) => {
  const { tPendingTranslation, translateWithNamespace } = useTranslationWrapper(useTranslation());
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const [isConsentChecked, setIsConsentChecked] = useState(false);
  const hasLoggedImpression = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      hasLoggedImpression.current = false;
      return;
    }
    if (hasLoggedImpression.current) {
      return;
    }

    // Count each displayed modal once, including reopens, without counting rerenders.
    hasLoggedImpression.current = true;
    logTaxHubDeliveryConsentPrompt(unifiedLogger, {
      disclosureVersion: ELECTRONIC_DELIVERY_DISCLOSURE_VERSION,
    });
  }, [isOpen, unifiedLogger]);

  if (!isOpen && isConsentChecked) {
    setIsConsentChecked(false);
  }

  const title = tPendingTranslation(
    'Paperless delivery',
    'Title of the electronic delivery modal',
    translationKey(
      'Agreement.ElectronicDelivery.PaperlessDelivery',
      TranslationNamespace.TaxDocumentation,
    ),
  );
  const terms = [
    {
      key: 'Agreement.ElectronicDelivery.Term1',
      text: tPendingTranslation(
        '1. Electronic Delivery Selection\nBy selecting "Go paperless," you agree to receive your U.S. information returns (including Form 1099-MISC, Form 1099-NEC, Form 1099-K-, Form 1042-S or other tax information returns (together, “U.S. tax information returns”)  electronically via the Roblox Creator Hub instead of receiving paper documents by mail.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term1', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term2',
      text: tPendingTranslation(
        '2. Right to Receive Paper Documents\nElectronic delivery is voluntary. If you do not accept this agreement, or if you later change your delivery preferences, Roblox will provide applicable U.S. tax information returns to you in paper form at the mailing address associated with the tax information indicated in the Roblox Creator Hub Taxes page.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term2', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term3',
      text: tPendingTranslation(
        '3. Scope and Duration\nYour consent applies to the U.S. tax information returns identified above for the current reporting year and future reporting years until you withdraw your consent or Roblox discontinues electronic delivery.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term3', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term4',
      text: tPendingTranslation(
        '4. Withdrawal of Consent\nYou may withdraw your consent at any time at no charge. To switch back to paper delivery, reach out to Roblox Support via the roblox.com/support page. \n\nNote: A withdrawal of consent does not affect any tax statement that was furnished electronically before the withdrawal became effective.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term4', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term5',
      text: tPendingTranslation(
        '5. Requesting Paper Copies\nEven if you opt into paperless delivery, you may request a physical paper copy of a previously issued U.S. tax information return. Paper copies can be requested from Roblox Support. Requesting a paper copy will not withdraw your consent to receive future U.S. tax information returns electronically.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term5', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term6',
      text: tPendingTranslation(
        '6. Email Notifications\nWhen your U.S. tax information returns are ready, Roblox will send an email notification to the primary contact email address associated with your Roblox account.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term6', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term7',
      text: tPendingTranslation(
        '7. Technical Requirements\nTo view, download, and print your electronic tax documents, you must have:\n\nA computer or mobile device with internet access.\n\nA modern web browser capable of 128-bit encryption.\n\nA PDF reader (e.g., Adobe Acrobat Reader or native PDF viewer).\n\nAn active email address to receive notification alerts.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term7', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term8',
      text: tPendingTranslation(
        '8. Maintaining Updated Contact Info\nYou are responsible for ensuring that your legal name, Taxpayer Identification Number (TIN/SSN/EIN), and contact email address remain accurate in the Creator Hub.\n\nYou may update your email address through the account settings page on Roblox. To update your legal name, mailing address, or Taxpayer Identification Number, you can submit new information on the Taxes page in the Creator Hub.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term8', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term9',
      text: tPendingTranslation(
        '9. Electronic Document Availability\nYour U.S tax information returns will be made available electronically on the Creator hub on or before January 31st following the reporting tax year and will remain accessible for online viewing and printing through at least October 15 of that same year.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey('Agreement.ElectronicDelivery.Term9', TranslationNamespace.TaxDocumentation),
      ),
    },
    {
      key: 'Agreement.ElectronicDelivery.Term10',
      text: tPendingTranslation(
        '10. Affirmative Consent\nBy checking the box below, you affirmatively consent to electronic delivery under this Agreement and confirm that you are able to access, download, and read U.S. tax information returns in the electronic format described above and have not withdrawn the consent before this statement is furnished.',
        "One of the terms for an agreement where a user's end of year tax forms can be delivered electronically",
        translationKey(
          'Agreement.ElectronicDelivery.Term10',
          TranslationNamespace.TaxDocumentation,
        ),
      ),
    },
  ];
  const consentLabel = tPendingTranslation(
    'Receive my tax forms electronically',
    'Sits next to the checkbox that creators will hit to receive their tax forms electronically',
    translationKey(
      'Agreement.ElectronicDelivery.ReceiveMyForms',
      TranslationNamespace.TaxDocumentation,
    ),
  );
  const consentHint = tPendingTranslation(
    'Tax forms will be sent to the email address associated with your Roblox account.',
    'Sits underneath ReceiveMyForms to give a quick notice of where creators will receive their forms',
    translationKey(
      'Agreement.ElectronicDelivery.EmailFormsNotice',
      TranslationNamespace.TaxDocumentation,
    ),
  );
  const agreeLabel = tPendingTranslation(
    'Agree',
    'Agree button on the modal',
    translationKey('Action.TaxDocumentation.Agree', TranslationNamespace.TaxDocumentation),
  );
  const cancelLabel = tPendingTranslation(
    'Cancel',
    'Button to dismiss the delete confirmation dialog without deleting',
    translationKey('Action.Cancel', TranslationNamespace.Controls),
  );
  const mailFallbackNote = tPendingTranslation(
    'You can always request mail delivery by contacting Support.',
    'Lets creators know that they can reach out to support to go back to manual tax forms',
    translationKey(
      'Agreement.ElectronicDelivery.SupportNotice',
      TranslationNamespace.TaxDocumentation,
    ),
  );
  const closeLabel = tPendingTranslation(
    'Close',
    'Accessibility label for closing the account-changed modal / Help Center.',
    translationKey('Action.Close', TranslationNamespace.TaxDocumentation),
  );

  const handleCheckedChange = useCallback((checkState: TCheckboxCheckState) => {
    setIsConsentChecked(checkState === true);
  }, []);
  const handleDismiss = useCallback(() => {
    if (isSaving) {
      return;
    }
    setIsConsentChecked(false);
    onDismiss();
  }, [isSaving, onDismiss]);
  const handleOpenChange = useCallback(
    (isDialogOpen: boolean) => {
      if (!isDialogOpen) {
        handleDismiss();
      }
    },
    [handleDismiss],
  );
  const handleAgree = useCallback(() => {
    if (isConsentChecked && !isSaving) {
      onAgree();
    }
  }, [isConsentChecked, isSaving, onAgree]);

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleOpenChange}
      size='Large'
      isModal
      hasCloseAffordance={!isSaving}
      closeLabel={closeLabel}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-large'>
          <DialogTitle className='text-heading-small content-emphasis margin-none'>
            {title}
          </DialogTitle>
          <div className='flex flex-col gap-medium max-height-[360px] scroll-y'>
            {terms.map(({ key, text }) => (
              <p
                key={key}
                className='text-body-medium content-default margin-none [white-space:pre-wrap]'>
                {text}
              </p>
            ))}
          </div>
        </DialogBody>
        <Divider />
        <div className='padding-x-xlarge padding-y-medium'>
          <Checkbox
            // Foundation top-aligns the box; center it against the label and hint together.
            className='items-center'
            size='Medium'
            placement='Start'
            label={consentLabel}
            hint={consentHint}
            isChecked={isConsentChecked}
            isDisabled={isSaving}
            onCheckedChange={handleCheckedChange}
          />
        </div>
        <Divider />
        <DialogFooter className='flex flex-col gap-small padding-top-large'>
          {hasSaveError && (
            <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
              {translateWithNamespace(TranslationNamespace.Error, 'Response.UnknownError')}
            </Alert>
          )}
          <div className='flex gap-xsmall width-full'>
            <Button
              variant='Emphasis'
              size='Medium'
              // Keep the intended emphasis treatment while awaiting the checkbox, overriding the
              // disabled button's standard background and opacity.
              className={
                isConsentChecked
                  ? 'fill basis-0'
                  : 'fill basis-0 !bg-system-emphasis !opacity-[0.5]'
              }
              isDisabled={!isConsentChecked || isSaving}
              isLoading={isSaving}
              onClick={handleAgree}>
              {agreeLabel}
            </Button>
            <Button
              variant='Standard'
              size='Medium'
              className='fill basis-0'
              isDisabled={isSaving}
              onClick={handleDismiss}>
              {cancelLabel}
            </Button>
          </div>
          <p className='text-body-small content-default margin-none'>{mailFallbackNote}</p>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(TaxFormDeliveryConsentDialog, [
  TranslationNamespace.TaxDocumentation,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
]);
