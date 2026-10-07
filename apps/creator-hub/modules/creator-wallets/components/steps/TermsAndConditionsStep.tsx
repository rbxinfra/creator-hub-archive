import { type ReactNode, useCallback, useId, useMemo, useState } from 'react';
import { Checkbox, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import {
  AirwallexConnectedAccountAgreementVersion,
  CreatorWalletTermsVersion,
} from '../../consts/onboardingTerms';
import { useAcceptOnboardingTerms } from '../../hooks/useCreatorWalletsApi';
import OnboardingStepLayout from './OnboardingStepLayout';
import TermsDocumentDialog from './TermsDocumentDialog';

interface TermsAndConditionsStepProps {
  onBack: () => void;
  onContinue: () => void;
  onCancel: () => void;
}

type TermsDocument = 'creatorWalletTerms' | 'connectedAccountAgreement';

interface TermsCheckboxProps {
  isChecked: boolean;
  onCheckedChange: (isChecked: boolean) => void;
  label: ReactNode;
}

const TermsCheckbox = ({ isChecked, onCheckedChange, label }: TermsCheckboxProps) => {
  const labelId = useId();
  const handleCheckedChange = useCallback(
    (checked: boolean | 'indeterminate') => onCheckedChange(checked === true),
    [onCheckedChange],
  );
  return (
    <div className='flex items-start gap-small'>
      <Checkbox
        size='Medium'
        placement='Start'
        aria-labelledby={labelId}
        isChecked={isChecked}
        onCheckedChange={handleCheckedChange}
      />
      <span id={labelId} className='text-body-medium content-emphasis'>
        {label}
      </span>
    </div>
  );
};

const TermsAndConditionsStep = ({ onBack, onContinue, onCancel }: TermsAndConditionsStepProps) => {
  const { tPendingTranslation, tPendingHtmlTranslation } = useTranslationWrapper(useTranslation());
  const acceptTerms = useAcceptOnboardingTerms();
  const [hasAcceptedWalletTerms, setHasAcceptedWalletTerms] = useState(false);
  const [hasAcceptedAgreement, setHasAcceptedAgreement] = useState(false);
  const [openDocument, setOpenDocument] = useState<TermsDocument | null>(null);
  const openWalletTerms = useCallback(() => setOpenDocument('creatorWalletTerms'), []);
  const openAgreement = useCallback(() => setOpenDocument('connectedAccountAgreement'), []);
  const handleDialogOpenChange = useCallback((isOpen: boolean) => {
    if (!isOpen) {
      setOpenDocument(null);
    }
  }, []);
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'Terms & Conditions',
        'Heading of the Roblox Wallet setup step where the creator accepts the terms.',
        translationKey('Heading.WalletTermsAndConditions', TranslationNamespace.Wallet),
      ),
      description: tPendingTranslation(
        'Please review and accept the terms to continue setting up Roblox Wallet.',
        'Introduces the documents the creator accepts during Roblox Wallet setup.',
        translationKey('Description.WalletTermsAndConditions', TranslationNamespace.Wallet),
      ),
      close: tPendingTranslation(
        'Close',
        'Button that closes a Roblox Wallet terms document.',
        translationKey('Action.CloseWalletTermsDocument', TranslationNamespace.Wallet),
      ),
      walletTermsTitle: tPendingTranslation(
        'Creator Wallet Terms',
        'Title of the Creator Wallet Terms document.',
        translationKey('Heading.CreatorWalletTerms', TranslationNamespace.Wallet),
      ),
      walletTermsBody: tPendingTranslation(
        'The Creator Wallet Terms will be available here soon.',
        'Placeholder shown until the Creator Wallet Terms document is published.',
        translationKey('Description.CreatorWalletTermsPlaceholder', TranslationNamespace.Wallet),
      ),
      agreementTitle: tPendingTranslation(
        'Airwallex Connected Account Agreement',
        'Title of the Airwallex Connected Account Agreement document.',
        translationKey('Heading.AirwallexAccountAgreement', TranslationNamespace.Wallet),
      ),
      agreementBody: tPendingTranslation(
        'The Airwallex Connected Account Agreement will be available here soon.',
        'Placeholder shown until the Airwallex Connected Account Agreement is published.',
        translationKey('Description.AirwallexAgreementPlaceholder', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );
  const renderDocumentLink = useCallback(
    (onOpen: () => void) => (chunks: ReactNode) => (
      <Link
        as='button'
        type='button'
        variant='Inline'
        underline='always'
        isExternal={false}
        className='!content-link'
        onClick={onOpen}>
        {chunks}
      </Link>
    ),
    [],
  );
  const walletTermsLabel = tPendingHtmlTranslation(
    'I have read and agree to the {linkStart}Creator Wallet Terms{linkEnd}.',
    'Checkbox label accepting the Creator Wallet Terms; the link opens the document.',
    translationKey('Label.AcceptCreatorWalletTerms', TranslationNamespace.Wallet),
    [{ opening: 'linkStart', closing: 'linkEnd', content: renderDocumentLink(openWalletTerms) }],
  );
  const agreementLabel = tPendingHtmlTranslation(
    'I have read and agree to the {linkStart}Airwallex Connected Account Agreement{linkEnd}.',
    'Checkbox label accepting the Airwallex Connected Account Agreement; the link opens it.',
    translationKey('Label.AcceptAirwallexAgreement', TranslationNamespace.Wallet),
    [{ opening: 'linkStart', closing: 'linkEnd', content: renderDocumentLink(openAgreement) }],
  );
  const { mutate } = acceptTerms;
  const handleContinue = useCallback(() => {
    mutate(
      {
        creatorWalletTermsVersion: CreatorWalletTermsVersion,
        airwallexConnectedAccountAgreementVersion: AirwallexConnectedAccountAgreementVersion,
      },
      { onSuccess: onContinue },
    );
  }, [mutate, onContinue]);

  return (
    <OnboardingStepLayout
      title={copy.title}
      description={copy.description}
      onBack={onBack}
      onContinue={handleContinue}
      onCancel={onCancel}
      isContinueDisabled={!hasAcceptedWalletTerms || !hasAcceptedAgreement}
      isContinueLoading={acceptTerms.isPending}
      hasError={acceptTerms.isError}>
      <div className='flex flex-col gap-large'>
        <TermsCheckbox
          isChecked={hasAcceptedWalletTerms}
          onCheckedChange={setHasAcceptedWalletTerms}
          label={walletTermsLabel}
        />
        <TermsCheckbox
          isChecked={hasAcceptedAgreement}
          onCheckedChange={setHasAcceptedAgreement}
          label={agreementLabel}
        />
      </div>
      <TermsDocumentDialog
        open={openDocument === 'creatorWalletTerms'}
        onOpenChange={handleDialogOpenChange}
        title={copy.walletTermsTitle}
        body={copy.walletTermsBody}
        closeLabel={copy.close}
      />
      <TermsDocumentDialog
        open={openDocument === 'connectedAccountAgreement'}
        onOpenChange={handleDialogOpenChange}
        title={copy.agreementTitle}
        body={copy.agreementBody}
        closeLabel={copy.close}
      />
    </OnboardingStepLayout>
  );
};

export default TermsAndConditionsStep;
