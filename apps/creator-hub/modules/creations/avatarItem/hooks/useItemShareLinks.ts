import { useCallback, useMemo } from 'react';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import creatorLinksClient from '@modules/clients/creatorLinks';
import type { CreatorLinkTarget, ListCreatorLinksParams } from '@modules/clients/creatorLinks';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import { Item } from '@modules/miscellaneous/common';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { getCreatorLinksPageQueryKey } from '@modules/react-query/creatorLinks/creatorLinksQueries';
import useGetMetadata from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import type CreationData from '../../common/interfaces/CreationData';
import isEligibleForMarketplaceShareLink from '../utils/isEligibleForMarketplaceShareLink';

// Enough to tell no links, one link, and more than one apart.
const ITEM_SHARE_LINKS_PAGE_SIZE = 2;
const ITEM_SHARE_LINKS_STALE_TIME_MS = 30 * 1000;

const getItemShareLinksQueryOptions = (
  target: CreatorLinkTarget,
  ownerGroupId: number | undefined,
) => {
  const params: ListCreatorLinksParams = {
    ...target,
    status: 'active',
    pageSize: ITEM_SHARE_LINKS_PAGE_SIZE,
    ownerGroupId,
  };
  return queryOptions({
    queryKey: getCreatorLinksPageQueryKey(params),
    queryFn: () => creatorLinksClient.listLinks(params),
    staleTime: ITEM_SHARE_LINKS_STALE_TIME_MS,
  });
};

/** The item's share link target, or undefined when the item can't have Marketplace share links. */
export function useItemShareLinkTarget(creation: CreationData): CreatorLinkTarget | undefined {
  const isBundle = creation.itemType === Item.Bundle;
  let targetId: number | string | undefined;
  if (isBundle) {
    targetId = creation.bundleId;
  } else if (creation.itemType === Item.CatalogAsset) {
    targetId = creation.assetId;
  }
  const canHaveShareLink =
    targetId !== undefined && !creation.isIEC && isEligibleForMarketplaceShareLink(creation);
  const { data: collectiblesMetadata } = useGetMetadata(itemconfigurationClient, canHaveShareLink);
  const isMarketplaceAffiliateLinkUiEnabled =
    collectiblesMetadata !== undefined &&
    'isMarketplaceAffiliateLinkUiEnabled' in collectiblesMetadata &&
    collectiblesMetadata.isMarketplaceAffiliateLinkUiEnabled === true;
  const isEligible = canHaveShareLink && isMarketplaceAffiliateLinkUiEnabled;

  return useMemo(
    () =>
      isEligible && targetId !== undefined
        ? { targetType: isBundle ? 'bundle' : 'asset', targetId: String(targetId) }
        : undefined,
    [isBundle, isEligible, targetId],
  );
}

export function useItemShareLinks(target: CreatorLinkTarget | undefined) {
  const group = useCurrentGroup();
  const { data } = useQuery({
    ...getItemShareLinksQueryOptions(target ?? { targetType: 'asset', targetId: '' }, group?.id),
    enabled: target !== undefined,
  });
  const links = data?.links ?? [];
  const hasMoreLinks = Boolean(data?.nextPageToken);
  return {
    links,
    hasMoreLinks,
    onlyLink: links.length === 1 && !hasMoreLinks ? links[0] : undefined,
    hasSeveralLinks: links.length > 1 || hasMoreLinks,
  };
}

export function usePrefetchItemShareLinks(target: CreatorLinkTarget | undefined) {
  const queryClient = useQueryClient();
  const group = useCurrentGroup();
  return useCallback(() => {
    if (target) {
      void queryClient.prefetchQuery(getItemShareLinksQueryOptions(target, group?.id));
    }
  }, [group?.id, queryClient, target]);
}
