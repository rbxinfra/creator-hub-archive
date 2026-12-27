import { CreatorHubPublishingParameters, IXPLayers } from '@modules/clients/ixpExperiments';
import { useIXPParameters } from '@modules/miscellaneous/hooks';

/**
 * Multi-asset search, sorting, and the search index archive filter on Development Items.
 * A value cached from an earlier visit counts as ready so returning creators skip the wait.
 */
const useEnableMultiAssetSearch = (): { isEnabled: boolean; isReady: boolean } => {
  const { isFetched, params } = useIXPParameters(IXPLayers.CreatorHubPublishing, {
    restoreInitialValueFromCache: true,
  });
  const value = params[CreatorHubPublishingParameters.EnableMultiAssetSearch];

  return { isEnabled: value === true, isReady: isFetched || value !== undefined };
};

export default useEnableMultiAssetSearch;
