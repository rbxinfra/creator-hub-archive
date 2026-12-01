import { useCallback, useState } from 'react';
import { useRouter } from 'next/router';
import { Button, Icon, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useOpenInSystemBrowser } from '../hooks/useOpenInSystemBrowser';

// Shown before the keys are published, so the notice is never blank.
const ENGLISH_FALLBACK = { fallbackToEnglishWhenMissing: true };

/** Shown instead of wallet setup inside the Roblox app, whose WebView blocks the legal links. */
const OpenInBrowserNotice = () => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { openInSystemBrowser } = useOpenInSystemBrowser();
  const { asPath: path } = useRouter();
  const [isOpening, setIsOpening] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const absoluteUrl =
    typeof window === 'undefined' ? path : new URL(path, window.location.origin).href;

  const title = tPendingTranslation(
    'Continue in your browser',
    'Heading shown in the Roblox app instead of Roblox Wallet setup, which has to be completed in a web browser.',
    translationKey('Heading.ContinueWalletInBrowser', TranslationNamespace.Wallet),
    undefined,
    ENGLISH_FALLBACK,
  );
  const body = tPendingTranslation(
    'Roblox Wallet setup isn’t available in the Roblox app. Open Creator Hub in your web browser to continue.',
    'Explains why Roblox Wallet setup is not shown in the Roblox app and what to do instead.',
    translationKey('Description.ContinueWalletInBrowser', TranslationNamespace.Wallet),
    undefined,
    ENGLISH_FALLBACK,
  );
  const openLabel = tPendingTranslation(
    'Open in browser',
    'Button in the Roblox app that opens Roblox Wallet setup in the device web browser.',
    translationKey('Action.OpenWalletInBrowser', TranslationNamespace.Wallet),
    undefined,
    ENGLISH_FALLBACK,
  );
  const copyLabel = tPendingTranslation(
    'Copy link',
    'Button in the Roblox app that copies the Roblox Wallet setup link to paste into a web browser.',
    translationKey('Action.CopyWalletLink', TranslationNamespace.Wallet),
    undefined,
    ENGLISH_FALLBACK,
  );
  const copiedLabel = tPendingTranslation(
    'Link copied',
    'Button label after the Roblox Wallet setup link was copied.',
    translationKey('Label.WalletLinkCopied', TranslationNamespace.Wallet),
    undefined,
    ENGLISH_FALLBACK,
  );

  const handleCopy = useCallback(async () => {
    try {
      await window.navigator.clipboard.writeText(absoluteUrl);
      setIsCopied(true);
    } catch {
      setIsCopied(false);
    }
  }, [absoluteUrl]);

  const handleOpen = useCallback(async () => {
    setIsOpening(true);
    try {
      const { opened } = await openInSystemBrowser(path, 'notice');
      // Some app versions can't hand off to a browser, so the tap must still give the user the link.
      if (!opened) {
        await handleCopy();
      }
    } finally {
      setIsOpening(false);
    }
  }, [handleCopy, openInSystemBrowser, path]);

  if (!ready) {
    return (
      <div className='flex justify-center padding-xlarge'>
        <ProgressCircle ariaLabel={title} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  return (
    <div className='flex width-full justify-center padding-x-[var(--size-800)]'>
      <div className='flex width-full max-width-[536px] flex-col items-center gap-xxlarge padding-top-[160px] text-align-x-center'>
        <Icon
          name='icon-regular-arrow-up-right-from-square'
          className='content-emphasis !size-[48px]'
        />
        <div className='flex flex-col gap-medium'>
          <h1 className='text-heading-medium content-emphasis margin-none'>{title}</h1>
          <p className='text-body-large content-default margin-none'>{body}</p>
        </div>
        <div className='flex wrap justify-center gap-medium'>
          <Button
            variant='Emphasis'
            size='Large'
            className='min-width-[168px]'
            isLoading={isOpening}
            onClick={() => {
              handleOpen().catch(() => undefined);
            }}>
            {openLabel}
          </Button>
          <Button
            variant='Standard'
            size='Large'
            className='min-width-[168px]'
            onClick={() => {
              handleCopy().catch(() => undefined);
            }}>
            {isCopied ? copiedLabel : copyLabel}
          </Button>
        </div>
        {/* Selectable so the link can still be copied by hand when the clipboard is unavailable. */}
        <p className='text-body-medium content-muted margin-none [overflow-wrap:anywhere] [user-select:all]'>
          {absoluteUrl}
        </p>
      </div>
    </div>
  );
};

export default withTranslation(OpenInBrowserNotice, [TranslationNamespace.Wallet]);
