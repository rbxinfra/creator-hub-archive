import { type KeyboardEvent, useCallback, useMemo, useState } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useSelectOnboardingAccountType } from '../../hooks/useCreatorWalletsApi';
import { OnboardingAccountType } from '../../types/creatorWalletsApi';
import AccountTypeOption from './AccountTypeOption';
import OnboardingStepLayout from './OnboardingStepLayout';

type SelectableAccountType =
  | typeof OnboardingAccountType.SoleProprietor
  | typeof OnboardingAccountType.IncorporatedCompany;

const ACCOUNT_TYPE_ORDER: readonly SelectableAccountType[] = [
  OnboardingAccountType.SoleProprietor,
  OnboardingAccountType.IncorporatedCompany,
];

const ARROW_KEY_STEPS: Partial<Record<string, number>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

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
  const [selectedAccountType, setSelectedAccountType] = useState<SelectableAccountType>(
    OnboardingAccountType.SoleProprietor,
  );
  const { mutate } = selectAccountType;
  const handleContinue = useCallback(() => {
    if (selectedAccountType !== OnboardingAccountType.SoleProprietor) {
      return;
    }
    mutate({ accountType: selectedAccountType }, { onSuccess: onContinue });
  }, [mutate, onContinue, selectedAccountType]);

  const selectSoleProprietor = useCallback(
    () => setSelectedAccountType(OnboardingAccountType.SoleProprietor),
    [],
  );
  const selectIncorporatedCompany = useCallback(
    () => setSelectedAccountType(OnboardingAccountType.IncorporatedCompany),
    [],
  );

  const handleOptionKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const step = ARROW_KEY_STEPS[event.key];
      if (step === undefined || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      event.preventDefault();
      const currentIndex = ACCOUNT_TYPE_ORDER.indexOf(selectedAccountType);
      const nextIndex =
        (currentIndex + step + ACCOUNT_TYPE_ORDER.length) % ACCOUNT_TYPE_ORDER.length;
      setSelectedAccountType(ACCOUNT_TYPE_ORDER[nextIndex]);
      const options =
        event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]');
      options?.[nextIndex]?.focus();
    },
    [selectedAccountType],
  );

  return (
    <OnboardingStepLayout
      title={copy.title}
      description={copy.description}
      onContinue={handleContinue}
      onCancel={onCancel}
      isContinueDisabled={selectedAccountType !== OnboardingAccountType.SoleProprietor}
      isContinueLoading={selectAccountType.isPending}
      hasError={selectAccountType.isError}>
      <div role='radiogroup' aria-label={copy.title} className='flex flex-col gap-xxlarge'>
        <AccountTypeOption
          icon='icon-regular-person'
          badgeLabel={copy.availableNow}
          label={copy.soleProprietor}
          description={copy.soleProprietorDescription}
          isSelected={selectedAccountType === OnboardingAccountType.SoleProprietor}
          onSelect={selectSoleProprietor}
          onKeyDown={handleOptionKeyDown}
        />
        <AccountTypeOption
          icon='icon-regular-three-people'
          badgeLabel={copy.comingSoon}
          label={copy.incorporatedCompany}
          description={copy.incorporatedCompanyDescription}
          isSelected={selectedAccountType === OnboardingAccountType.IncorporatedCompany}
          isAvailable={false}
          onSelect={selectIncorporatedCompany}
          onKeyDown={handleOptionKeyDown}
        />
      </div>
    </OnboardingStepLayout>
  );
};

export default AccountTypeStep;
