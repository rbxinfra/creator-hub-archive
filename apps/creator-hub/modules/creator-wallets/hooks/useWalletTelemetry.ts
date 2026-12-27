import { useCallback, useLayoutEffect, useRef } from 'react';
import { useThemeMode } from '@rbx/settings';
import { isWebViewAvailable } from '@rbx/studio-webview';
import { useOptionalUnifiedLoggerProvider } from '@rbx/unified-logger/react';
import {
  getWalletDeviceClass,
  mapThemeOptionToTelemetry,
  type WalletTelemetryContext,
  type WalletTelemetryLogger,
} from '../utils/walletTelemetry';

export type WalletTelemetryFn<P> = (
  logger: WalletTelemetryLogger,
  context: WalletTelemetryContext,
  parameters: P,
) => void;

export type TrackWalletEvent = <P>(log: WalletTelemetryFn<P>, parameters: P) => void;

/**
 * Logs a wallet event with the device, theme, and Studio context read at the time it fires.
 * Does nothing when no logger provider is mounted.
 */
export const useWalletTelemetry = (): TrackWalletEvent => {
  const unifiedLogger = useOptionalUnifiedLoggerProvider()?.unifiedLogger;
  const { themeMode, themeOption } = useThemeMode();
  // Read through a ref so a new logger or theme doesn't change the callback's identity.
  const latest = useRef({ unifiedLogger, themeMode, themeOption });
  useLayoutEffect(() => {
    latest.current = { unifiedLogger, themeMode, themeOption };
  }, [themeMode, themeOption, unifiedLogger]);

  return useCallback(<P>(log: WalletTelemetryFn<P>, parameters: P) => {
    const { unifiedLogger: logger, themeMode: mode, themeOption: option } = latest.current;
    if (!logger) {
      return;
    }
    log(
      logger,
      {
        deviceClass: getWalletDeviceClass(window.innerWidth),
        themeMode: mode,
        themeOption: mapThemeOptionToTelemetry(option),
        isStudioWebview: isWebViewAvailable(),
      },
      parameters,
    );
  }, []);
};
