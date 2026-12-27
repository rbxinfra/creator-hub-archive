import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import type {
  getDisplayNameParams,
  getLinkPathParams,
} from '../constants/BreadcrumbsItemConstants';
import useNavigationItemGroupState from './useNavigationItemGroupState';

export default function useAppBreadcrumbsData() {
  const { pathname, query } = useRouter();
  const { translate } = useTranslation();
  const {
    itemNameMapping,
    currentItemType,
    currentItemGroupId,
    isCurrentItemLoading,
    hasCurrentItemLoadError,
    id,
    badgeId,
    passId,
    groupId,
    assetId,
    bundleId,
    experienceSubscriptionId,
    lookId,
    developerItemDetails,
    experimentId,
    environmentId,
  } = useNavigationItemGroupState();
  // Compute function pages key their routes by the function's asset id.
  const computeFunctionAssetId = pathname.includes('/compute-functions/[assetId]')
    ? readQueryValue(query.assetId)
    : undefined;

  const displayNameParam: getDisplayNameParams = useMemo(() => {
    return {
      translate,
      itemType: currentItemType,
      pathname,
    };
  }, [currentItemType, pathname, translate]);

  const pathLinkParams: getLinkPathParams = useMemo(() => {
    return {
      baseId: id?.toString(),
      badgeId: badgeId?.toString(),
      passId,
      groupId:
        groupId?.toString() ?? (currentItemGroupId ? currentItemGroupId.toString() : undefined),
      assetId,
      bundleId,
      developerItemId: developerItemDetails?.id ?? undefined,
      associatedItemType: currentItemType,
      experienceSubscriptionId,
      environmentId: environmentId ?? undefined,
      experimentId: experimentId ?? undefined,
      lookId: lookId ?? undefined,
      computeFunctionAssetId,
      pathname,
    } satisfies getLinkPathParams;
  }, [
    id,
    badgeId,
    passId,
    groupId,
    currentItemGroupId,
    assetId,
    bundleId,
    developerItemDetails?.id,
    currentItemType,
    experienceSubscriptionId,
    environmentId,
    experimentId,
    lookId,
    computeFunctionAssetId,
    pathname,
  ]);

  return {
    itemNameMapping,
    pathLinkParams,
    displayNameParam,
    currentItemType,
    currentItemGroupId,
    isCurrentItemLoading,
    hasCurrentItemLoadError,
  };
}
