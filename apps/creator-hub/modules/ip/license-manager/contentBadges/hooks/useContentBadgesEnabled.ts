import { IXPLayers, LicenseManagerParameters } from '@modules/clients/ixpExperiments';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';

export const useContentBadgesEnabled = () => {
  const { isFetched, params } = useIXPParameters(IXPLayers.LicenseManager);
  return isFetched && params[LicenseManagerParameters.EnableContentBadges] === true;
};
