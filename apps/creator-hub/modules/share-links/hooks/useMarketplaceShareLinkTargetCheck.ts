import { skipToken, useQuery } from '@tanstack/react-query';
import type { RobloxItemConfigurationApiMarketplaceItem as MarketplaceItem } from '@rbx/client-itemconfiguration/v1';
import { useAuthentication } from '@modules/authentication/providers';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { hasMarketplaceShareLinkStatus } from '@modules/creations/avatarItem/utils/isEligibleForMarketplaceShareLink';
import type { Asset } from '@modules/miscellaneous/common';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import getAssetTypeFromId from '../utils/getAssetTypeFromId';
import type { TMarketplaceItem } from './useMarketplaceItemSearch';

export type TMarketplaceShareLinkTargetProblem =
  | 'notFound'
  | 'noAccess'
  | 'notOwner'
  | 'notEligible'
  | 'free';

export type TMarketplaceShareLinkTargetCheck =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ineligible'; problem: TMarketplaceShareLinkTargetProblem }
  | { status: 'eligible'; name?: string; assetType?: Asset };

export type TMarketplaceItemLookup =
  | { item: MarketplaceItem }
  | { problem: 'notFound' | 'noAccess' };

const STALE_TIME_MS = 60 * 1000;

const lookUpItem = async (target: TMarketplaceItem): Promise<TMarketplaceItemLookup> => {
  try {
    const response = await itemconfigurationClient.getItem(
      target.targetType === 'bundle',
      target.targetId,
    );
    return response.item ? { item: response.item } : { problem: 'notFound' };
  } catch (error) {
    const status = getResponseFromError(error)?.status;
    if (status === 404) {
      return { problem: 'notFound' };
    }
    if (status === 403) {
      return { problem: 'noAccess' };
    }
    throw error;
  }
};

const getMarketplaceItemLookupQueryKey = (target: TMarketplaceItem | undefined) =>
  ['marketplace-share-link-target', target?.targetType, target?.targetId] as const;

export const getMarketplaceItemLookupQuery = (target: TMarketplaceItem) => ({
  queryKey: getMarketplaceItemLookupQueryKey(target),
  queryFn: () => lookUpItem(target),
  staleTime: STALE_TIME_MS,
  retry: false,
});

export const getLookedUpAssetType = (target: TMarketplaceItem, item: MarketplaceItem) =>
  target.targetType === 'asset'
    ? getAssetTypeFromId(item.marketplaceItemDetails?.assetDetails?.assetType)
    : undefined;

export default function useMarketplaceShareLinkTargetCheck(
  target: TMarketplaceItem | undefined,
): TMarketplaceShareLinkTargetCheck | undefined {
  const { user } = useAuthentication();
  const group = useCurrentGroup();

  const { data, isPending, isError } = useQuery({
    queryKey: getMarketplaceItemLookupQueryKey(target),
    queryFn: target ? () => lookUpItem(target) : skipToken,
    staleTime: STALE_TIME_MS,
    retry: false,
  });

  if (!target) {
    return undefined;
  }
  if (isPending) {
    return { status: 'loading' };
  }
  if (isError) {
    return { status: 'error' };
  }
  if ('problem' in data) {
    return { status: 'ineligible', problem: data.problem };
  }

  const { item } = data;
  const isOwner = group
    ? item.creator?.group?.groupId === group.id
    : user?.id !== undefined && item.creator?.user?.userId === user.id;
  if (!isOwner) {
    return { status: 'ineligible', problem: 'notOwner' };
  }
  if (
    !hasMarketplaceShareLinkStatus({
      moderationStatus: item.moderationStatus,
      isDelisted: item.delistingStatus?.status === 1,
      saleLocationType: item.saleLocation?.saleLocationType,
    })
  ) {
    return { status: 'ineligible', problem: 'notEligible' };
  }
  if (item.price === 0) {
    return { status: 'ineligible', problem: 'free' };
  }
  return {
    status: 'eligible',
    name: item.name,
    assetType: getLookedUpAssetType(target, item),
  };
}
