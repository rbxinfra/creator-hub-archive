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
import {
  AirwallexConnectedAccountAgreementUrl,
  AirwallexPrivacyPolicyUrl,
  CreatorWalletTermsUrl,
  RobloxPrivacyPolicyUrl,
} from '../../consts/walletLegalLinks';
import { useAcceptOnboardingTerms } from '../../hooks/useCreatorWalletsApi';
import OnboardingStepLayout from './OnboardingStepLayout';

interface TermsAndConditionsStepProps {
  onBack: () => void;
  onContinue: () => void;
  onCancel: () => void;
}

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

const renderDocumentLink = (href: string) => (chunks: ReactNode) => (
  <Link
    href={href}
    target='_blank'
    rel='noreferrer'
    variant='Inline'
    underline='always'
    isExternal={false}>
    {chunks}
  </Link>
);

const TermsAndConditionsStep = ({ onBack, onContinue, onCancel }: TermsAndConditionsStepProps) => {
  const { tPendingTranslation, tPendingHtmlTranslation } = useTranslationWrapper(useTranslation());
  const acceptTerms = useAcceptOnboardingTerms();
  const [hasAcceptedWalletTerms, setHasAcceptedWalletTerms] = useState(false);
  const [hasAcceptedAgreement, setHasAcceptedAgreement] = useState(false);
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'Terms & Conditions',
        'Heading of the Roblox Wallet setup step where the creator accepts the terms.',
        translationKey('Heading.WalletTermsAndConditions', TranslationNamespace.Wallet),
      ),
      description: tPendingTranslation(
        'By clicking “Continue”, I agree to the following terms and conditions and to provide additional information in order to complete my application to open a Roblox Wallet.',
        'Introduces the documents the creator agrees to in the Roblox Wallet setup terms step.',
        translationKey('Description.WalletTermsAgreement', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );
  const walletTermsLabel = tPendingHtmlTranslation(
    'I have read and agree to the {linkStart}Creator Wallet Terms{linkEnd} and {privacyLinkStart}Roblox Privacy Policy{privacyLinkEnd}.',
    'Checkbox label accepting the Creator Wallet Terms and Roblox Privacy Policy; each name links to its document.',
    translationKey('Label.AcceptCreatorWalletTermsAndPrivacy', TranslationNamespace.Wallet),
    [
      {
        opening: 'linkStart',
        closing: 'linkEnd',
        content: renderDocumentLink(CreatorWalletTermsUrl),
      },
      {
        opening: 'privacyLinkStart',
        closing: 'privacyLinkEnd',
        content: renderDocumentLink(RobloxPrivacyPolicyUrl),
      },
    ],
  );
  const agreementLabel = tPendingHtmlTranslation(
    'I have read and agree to the {linkStart}Airwallex Connected Account Agreement{linkEnd} and {privacyLinkStart}Airwallex Privacy Policy{privacyLinkEnd}.',
    'Checkbox label accepting the Airwallex Connected Account Agreement and Airwallex Privacy Policy; each name links to its document.',
    translationKey('Label.AcceptAirwallexAgreementAndPrivacy', TranslationNamespace.Wallet),
    [
      {
        opening: 'linkStart',
        closing: 'linkEnd',
        content: renderDocumentLink(AirwallexConnectedAccountAgreementUrl),
      },
      {
        opening: 'privacyLinkStart',
        closing: 'privacyLinkEnd',
        content: renderDocumentLink(AirwallexPrivacyPolicyUrl),
      },
    ],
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
    </OnboardingStepLayout>
  );
};

export default TermsAndConditionsStep;
