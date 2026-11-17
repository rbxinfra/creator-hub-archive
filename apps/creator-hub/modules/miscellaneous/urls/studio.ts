import { Platform, getCurrentPlatform } from '@rbx/core';
import { windowsDownloadURL, macOSDownloadURL } from '../common/constants/urlConstants';

export const getDownloadUrl = () => {
  const currentPlatform = getCurrentPlatform();
  if (currentPlatform === null) {
    return null;
  }
  switch (currentPlatform) {
    case Platform.Windows:
      return windowsDownloadURL;
    case Platform.macOS:
      return macOSDownloadURL;
    case Platform.Linux:
    case Platform.Unix:
    case Platform.iOS:
    case Platform.Android:
    case Platform.Unknown:
    default:
      return null;
  }
};
