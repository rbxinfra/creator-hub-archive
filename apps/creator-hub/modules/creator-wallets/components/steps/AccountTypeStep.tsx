import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useSelectOnboardingAccountType } from '../../hooks/useCreatorWalletsApi';
import { OnboardingAccountType } from '../../types/creatorWalletsApi';
import AccountTypeOption from './AccountTypeOption';
import OnboardingStepLayout from './OnboardingStepLayout';

interface AccountTypeStepProps {
  onContinue: () => void;
  onCancel: () => void;
}

const AccountTypeStep = ({ onContinue, onCancel }: AccountTypeStepProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const selectAccountType = useSelectOnboardingAccountType();
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'Account type',
        'Heading of the Roblox Wallet setup step where the creator picks an account type.',
        translationKey('Heading.WalletAccountType', TranslationNamespace.Wallet),
      ),
      description: tPendingTranslation(
        'The Roblox Wallet is currently available to individual creators (sole proprietors) in the U.S. who are 18 or older. If you’re not eligible yet, check back as Roblox Wallets is rolled out to more users.',
        'Explains who can choose an account type during Roblox Wallet setup.',
        translationKey('Description.WalletAccountType', TranslationNamespace.Wallet),
      ),
      availableNow: tPendingTranslation(
        'Available now',
        'Badge on an account type that creators can choose today.',
        translationKey('Label.AccountTypeAvailableNow', TranslationNamespace.Wallet),
      ),
      comingSoon: tPendingTranslation(
        'Coming soon',
        'Badge on an account type that creators cannot choose yet.',
        translationKey('Label.AccountTypeComingSoon', TranslationNamespace.Wallet),
      ),
      soleProprietor: tPendingTranslation(
        'Sole proprietor',
        'Name of the sole proprietor Roblox Wallet account type.',
        translationKey('Label.SoleProprietor', TranslationNamespace.Wallet),
      ),
      soleProprietorDescription: tPendingTranslation(
        "If you earn on Roblox, you're a sole proprietor by default.",
        'Description of the sole proprietor Roblox Wallet account type.',
        translationKey('Description.SoleProprietor', TranslationNamespace.Wallet),
      ),
      incorporatedCompany: tPendingTranslation(
        'Incorporated company',
        'Name of the incorporated company Roblox Wallet account type.',
        translationKey('Label.IncorporatedCompany', TranslationNamespace.Wallet),
      ),
      incorporatedCompanyDescription: tPendingTranslation(
        'Requires registration as an incorporated business in your local jurisdiction.',
        'Description of the incorporated company Roblox Wallet account type.',
        translationKey('Description.IncorporatedCompany', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );
  const { mutate } = selectAccountType;
  const handleContinue = useCallback(() => {
    mutate({ accountType: OnboardingAccountType.SoleProprietor }, { onSuccess: onContinue });
  }, [mutate, onContinue]);

  return (
    <OnboardingStepLayout
      title={copy.title}
      description={copy.description}
      onContinue={handleContinue}
      onCancel={onCancel}
      isContinueLoading={selectAccountType.isPending}
      hasError={selectAccountType.isError}>
      <div role='radiogroup' aria-label={copy.title} className='flex flex-col gap-xxlarge'>
        <AccountTypeOption
          icon='icon-regular-person'
          badgeLabel={copy.availableNow}
          label={copy.soleProprietor}
          description={copy.soleProprietorDescription}
          isSelected
        />
        <AccountTypeOption
          icon='icon-regular-three-people'
          badgeLabel={copy.comingSoon}
          label={copy.incorporatedCompany}
          description={copy.incorporatedCompanyDescription}
          isSelected={false}
          isDisabled
        />
      </div>
    </OnboardingStepLayout>
  );
};

export default AccountTypeStep;
