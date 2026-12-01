import { useSyncExternalStore } from 'react';
import { getRobloxAppPlatform } from '../utils/robloxApp';

const subscribeToUserAgent = () => () => undefined;
const getIsInRobloxApp = () => getRobloxAppPlatform(window.navigator.userAgent) !== null;
const getServerSnapshot = () => null;

/**
 * True inside the mobile Roblox app's WebView, false elsewhere (including Studio), and null while
 * server rendering or hydrating.
 */
export const useIsInRobloxApp = (): boolean | null =>
  useSyncExternalStore<boolean | null>(subscribeToUserAgent, getIsInRobloxApp, getServerSnapshot);
