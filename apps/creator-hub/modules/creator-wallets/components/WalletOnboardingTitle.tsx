import {
  createContext,
  type FunctionComponent,
  type PropsWithChildren,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

/** `setup` during the setup steps, `apply` on the application status screens. */
export type WalletPageTitle = 'wallet' | 'setup' | 'apply';

interface WalletOnboardingTitleContextValue {
  title: WalletPageTitle;
  setTitle: (title: WalletPageTitle) => void;
}

const WalletOnboardingTitleContext = createContext<WalletOnboardingTitleContextValue>({
  title: 'wallet',
  setTitle: () => undefined,
});

/** Wraps the page layout so the onboarding content can change the layout's title. */
export const WalletOnboardingTitleProvider: FunctionComponent<PropsWithChildren> = ({
  children,
}) => {
  const [title, setTitle] = useState<WalletPageTitle>('wallet');
  const value = useMemo(() => ({ title, setTitle }), [title]);
  return (
    <WalletOnboardingTitleContext.Provider value={value}>
      {children}
    </WalletOnboardingTitleContext.Provider>
  );
};

/** Shows `title` in the page layout, and restores the wallet title on unmount. */
export const useWalletPageTitle = (title: WalletPageTitle) => {
  const { setTitle } = useContext(WalletOnboardingTitleContext);
  useEffect(() => {
    setTitle(title);
  }, [setTitle, title]);
  useEffect(() => () => setTitle('wallet'), [setTitle]);
};

const WalletOnboardingTitle: FunctionComponent = () => {
  const { title } = useContext(WalletOnboardingTitleContext);
  const { translateWithNamespace, tPendingTranslation } = useTranslationWrapper(useTranslation());
  switch (title) {
    case 'setup':
      return tPendingTranslation(
        'Set up your Roblox Wallet',
        'Page title shown above every Roblox Wallet setup step.',
        translationKey('Heading.SetUpRobloxWallet', TranslationNamespace.Wallet),
      );
    case 'apply':
      return tPendingTranslation(
        'Apply for your Roblox Wallet',
        'Page title shown above a Roblox Wallet application status screen, such as a rejected or approved application.',
        translationKey('Heading.ApplyForRobloxWallet', TranslationNamespace.Wallet),
      );
    case 'wallet':
      return translateWithNamespace(TranslationNamespace.Navigation, 'Heading.RobloxWallet');
    default: {
      const unhandledTitle: never = title;
      return unhandledTitle;
    }
  }
};

export default withTranslation(WalletOnboardingTitle, [
  TranslationNamespace.Wallet,
  TranslationNamespace.Navigation,
]);
