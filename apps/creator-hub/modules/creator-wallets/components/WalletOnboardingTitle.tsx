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

interface WalletOnboardingTitleContextValue {
  isSetupInProgress: boolean;
  setIsSetupInProgress: (isSetupInProgress: boolean) => void;
}

const WalletOnboardingTitleContext = createContext<WalletOnboardingTitleContextValue>({
  isSetupInProgress: false,
  setIsSetupInProgress: () => undefined,
});

/** Wraps the page layout so the onboarding content can change the layout's title. */
export const WalletOnboardingTitleProvider: FunctionComponent<PropsWithChildren> = ({
  children,
}) => {
  const [isSetupInProgress, setIsSetupInProgress] = useState(false);
  const value = useMemo(() => ({ isSetupInProgress, setIsSetupInProgress }), [isSetupInProgress]);
  return (
    <WalletOnboardingTitleContext.Provider value={value}>
      {children}
    </WalletOnboardingTitleContext.Provider>
  );
};

/** Returns a setter for the setup title, and restores the wallet title on unmount. */
export const useWalletSetupTitle = () => {
  const { setIsSetupInProgress } = useContext(WalletOnboardingTitleContext);
  useEffect(() => () => setIsSetupInProgress(false), [setIsSetupInProgress]);
  return setIsSetupInProgress;
};

const WalletOnboardingTitle: FunctionComponent = () => {
  const { isSetupInProgress } = useContext(WalletOnboardingTitleContext);
  const { translateWithNamespace, tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <>
      {isSetupInProgress
        ? tPendingTranslation(
            'Set up your Roblox Wallet',
            'Page title shown above every Roblox Wallet setup step.',
            translationKey('Heading.SetUpRobloxWallet', TranslationNamespace.Wallet),
          )
        : translateWithNamespace(TranslationNamespace.Navigation, 'Heading.RobloxWallet')}
    </>
  );
};

export default withTranslation(WalletOnboardingTitle, [
  TranslationNamespace.Wallet,
  TranslationNamespace.Navigation,
]);
