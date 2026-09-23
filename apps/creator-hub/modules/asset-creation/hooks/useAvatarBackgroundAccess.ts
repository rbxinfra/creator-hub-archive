import { useEffect, useState } from 'react';
import { getUploadableMarketplaceItemTypes } from '@modules/creations/menu/constants/MenuConstants';
import { Asset } from '@modules/miscellaneous/common';

/**
 * Returns whether the current creator can access the Creations > Avatar Items > Backgrounds sub-tab.
 * Used to gate the upload-CTA enhancements for non-avatar-background asset types so only
 * Backgrounds-eligible creators see them.
 */
const useAvatarBackgroundAccess = (): boolean => {
  const [hasAllowedBackground, setHasAllowedBackground] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    getUploadableMarketplaceItemTypes()
      .then(({ assetTypes }) => {
        if (!cancelled) {
          setHasAllowedBackground(assetTypes.has(Asset.AvatarBackground));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasAllowedBackground(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return hasAllowedBackground;
};

export default useAvatarBackgroundAccess;
