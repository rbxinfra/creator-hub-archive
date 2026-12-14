import { Platform, device } from '@rbx/core';
import { EClientBinaryType } from '@modules/clients/clientsettings';
import { isValidArrayEnumValue } from '../utils/enumUtils';

const { getCurrentPlatform } = device;

const STUDIO_PROTOCOL_SCHEMES = [
  'roblox-studio-sitetest3',
  'roblox-studio-sitetest2',
  'roblox-studio-sitetest1',
  'roblox-studio',
  'roblox-studio-qq',
] as const;
type TStudioProtocolScheme = (typeof STUDIO_PROTOCOL_SCHEMES)[number];

export const getStudioDistributorType = (): 'Global' => {
  return 'Global';
};

export const getStudioBinaryType = (): EClientBinaryType => {
  const currentPlatform = getCurrentPlatform();

  if (currentPlatform === Platform.macOS) {
    return EClientBinaryType.MacStudio;
  }
  return EClientBinaryType.WindowsStudio;
};

export const getStudioProtocolScheme = (): TStudioProtocolScheme => {
  const currentPlatform = getCurrentPlatform();

  if (process.env.studioProtocol === 'roblox-studio-qq' && currentPlatform !== Platform.Windows) {
    return 'roblox-studio';
  }

  const { studioProtocol } = process.env;
  return isValidArrayEnumValue(STUDIO_PROTOCOL_SCHEMES, studioProtocol)
    ? studioProtocol
    : 'roblox-studio';
};
