import { type FunctionComponent, useEffect, useSyncExternalStore } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

/** `setup` during the setup steps, `apply` on the application status screens. */
export type WalletPageTitle = 'wallet' | 'setup' | 'apply';

/*
 * Module state instead of a context provider: a provider would have to wrap the whole finance
 * layout, which would make the Roblox Wallet layout a different element type from the other
 * finance pages and remount the layout on every switch. Only effects write it, so the server
 * render always sees the default title.
 */
let currentTitle: WalletPageTitle = 'wallet';
const listeners = new Set<() => void>();

const setTitle = (title: WalletPageTitle) => {
  if (title === currentTitle) {
    return;
  }
  currentTitle = title;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getTitle = () => currentTitle;
const getServerTitle = (): WalletPageTitle => 'wallet';

/** Shows `title` in the page layout, and restores the wallet title on unmount. */
export const useWalletPageTitle = (title: WalletPageTitle) => {
  useEffect(() => {
    setTitle(title);
  }, [title]);
  useEffect(() => () => setTitle('wallet'), []);
};

const WalletOnboardingTitle: FunctionComponent = () => {
  const title = useSyncExternalStore(subscribe, getTitle, getServerTitle);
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
