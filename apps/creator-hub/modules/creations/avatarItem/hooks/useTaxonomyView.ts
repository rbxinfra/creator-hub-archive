import { useQueryParams } from '@modules/miscellaneous/hooks';
import {
  isAllAssetTypesActiveTab,
  isAvatarLooksActiveTab,
  isRecentsActiveTab,
  isTaxonomyActiveTab,
} from '../utils/taxonomyRoutingUtils';

export interface TaxonomyViewState {
  /** The grid should filter by taxonomy category. */
  isTaxonomyView: boolean;
  /**
   * The grid should list the creator's avatar looks. Mutually exclusive with
   * {@link TaxonomyViewState.isTaxonomyView}: looks are served by the look system, not by category.
   */
  isAvatarLooksView: boolean;
}

/** Resolves what the Avatar Items page should list, which follows `activeTab` alone. */
const useTaxonomyView = (): TaxonomyViewState => {
  const [{ activeTab }] = useQueryParams(['activeTab']);

  const isAvatarLooksView = isAvatarLooksActiveTab(activeTab);

  return {
    // The tabs that live in this namespace without being categories filter by something other than a
    // taxonomy id, so none of them drive the category listing.
    isTaxonomyView:
      isTaxonomyActiveTab(activeTab) &&
      !isAllAssetTypesActiveTab(activeTab) &&
      !isRecentsActiveTab(activeTab) &&
      !isAvatarLooksView,
    isAvatarLooksView,
  };
};

export default useTaxonomyView;
