import { Platform, getCurrentPlatform } from '@rbx/core';
import type { TStudioProtocolScheme } from '@rbx/studio';
import type { TBuildTarget, TRobloxEnvironment } from '../types';

export const getStudioDistributorType = (): 'Global' => 'Global';

const PROTOCOL_SCHEME_BY_ENVIRONMENT: Record<TRobloxEnvironment, TStudioProtocolScheme> = {
  development: 'roblox-studio',
  production: 'roblox-studio',
  sitetest1: 'roblox-studio-sitetest1',
  sitetest2: 'roblox-studio-sitetest2',
  sitetest3: 'roblox-studio-sitetest3',
};

/**
 * Derives the Studio deeplink protocol scheme from the navigation environment/target. Mirrors the
 * scheme the host apps configure per build: Luobu (China) Windows launches Studio through the `qq`
 * scheme, every other platform/target uses the environment-specific `roblox-studio*` scheme.
 */
export const getStudioProtocolScheme = (
  target: TBuildTarget,
  robloxEnvironment: TRobloxEnvironment,
): TStudioProtocolScheme => {
  if (target === 'luobu' && getCurrentPlatform() === Platform.Windows) {
    return 'roblox-studio-qq';
  }

  return PROTOCOL_SCHEME_BY_ENVIRONMENT[robloxEnvironment];
};
