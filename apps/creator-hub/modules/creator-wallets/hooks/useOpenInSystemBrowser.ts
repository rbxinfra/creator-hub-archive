import { useCallback, useSyncExternalStore } from 'react';
import { useFlag } from '@rbx/flags';
import {
  walletOpenInBrowserAndroid,
  walletOpenInBrowserIos,
} from '@generated/flags/creatorBusiness';
import {
  getRobloxAppMinorVersion,
  getRobloxAppPlatform,
  getSystemBrowserCandidates,
  openInSystemBrowser,
  type OpenInSystemBrowserResult,
} from '../utils/openInSystemBrowser';
import {
  logWalletOpenInBrowserAttempt,
  type WalletOpenInBrowserEntryPoint,
} from '../utils/walletTelemetry';
import { useWalletTelemetry } from './useWalletTelemetry';

const subscribeToUserAgent = () => () => undefined;
const getIsInRobloxApp = () => getRobloxAppPlatform(window.navigator.userAgent) !== null;
const getServerSnapshot = () => null;

/**
 * True inside the mobile Roblox app's WebView, false elsewhere (including Studio), and null while
 * server rendering or hydrating.
 */
export const useIsInRobloxApp = (): boolean | null =>
  useSyncExternalStore<boolean | null>(subscribeToUserAgent, getIsInRobloxApp, getServerSnapshot);

/** Hands a Creator Hub path to the device's browser when the app WebView supports it. */
export const useOpenInSystemBrowser = () => {
  const isInRobloxApp = useIsInRobloxApp();
  const { value: androidEnabled } = useFlag(walletOpenInBrowserAndroid);
  const { value: iosEnabled } = useFlag(walletOpenInBrowserIos);
  const track = useWalletTelemetry();

  const open = useCallback(
    async (
      path: string,
      entryPoint: WalletOpenInBrowserEntryPoint,
    ): Promise<OpenInSystemBrowserResult> => {
      const { userAgent } = window.navigator;
      const platform = getRobloxAppPlatform(userAgent) ?? 'unknown';
      const appMinorVersion = getRobloxAppMinorVersion(userAgent);
      const candidates = getSystemBrowserCandidates(
        new URL(path, window.location.origin).href,
        userAgent,
        { android: androidEnabled === true, ios: iosEnabled === true },
      );
      if (candidates.length === 0) {
        track(logWalletOpenInBrowserAttempt, {
          entryPoint,
          platform,
          appMinorVersion,
          candidate: 'none',
          opened: false,
        });
        return { opened: false };
      }
      return openInSystemBrowser(candidates, {
        onAttempt: (candidate, opened) =>
          track(logWalletOpenInBrowserAttempt, {
            entryPoint,
            platform,
            appMinorVersion,
            candidate,
            opened,
          }),
      });
    },
    [androidEnabled, iosEnabled, track],
  );

  return { isInRobloxApp, openInSystemBrowser: open };
};
