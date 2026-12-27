import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum as CatalogItemType } from '@rbx/client-catalog/v1';
import catalogClient from '@modules/clients/catalog';
import type { CreatorLink } from '@modules/clients/creatorLinks';

const ITEM_NAMES_STALE_TIME_MS = 5 * 60 * 1000;

export const getCreatorLinkItemKey = (targetType: string, targetId: string | number) =>
  `${targetType}:${targetId}`;

const getCatalogItemType = (targetType: string) => {
  switch (targetType) {
    case 'asset':
      return CatalogItemType.NUMBER_1;
    case 'bundle':
      return CatalogItemType.NUMBER_2;
    default:
      return undefined;
  }
};

const getTargetTypeFromCatalog = (itemType: unknown) => {
  if (itemType === 'Asset' || itemType === CatalogItemType.NUMBER_1) {
    return 'asset';
  }
  if (itemType === 'Bundle' || itemType === CatalogItemType.NUMBER_2) {
    return 'bundle';
  }
  return undefined;
};

export default function useCreatorLinkItemNames(
  links: ReadonlyArray<Pick<CreatorLink, 'targetType' | 'targetId'>>,
): Map<string, string> {
  const items = useMemo(
    () =>
      links.flatMap((link) => {
        const itemType = getCatalogItemType(link.targetType);
        const id = Number(link.targetId);
        return itemType !== undefined && Number.isSafeInteger(id) ? [{ id, itemType }] : [];
      }),
    [links],
  );

  const { data } = useQuery({
    queryKey: [
      'creator-link-item-names',
      items.map(({ id, itemType }) => getCreatorLinkItemKey(String(itemType), id)),
    ],
    queryFn: async () => (await catalogClient.postItemDetails(items)).data ?? [],
    enabled: items.length > 0,
    staleTime: ITEM_NAMES_STALE_TIME_MS,
  });

  return useMemo(() => {
    const names = new Map<string, string>();
    data?.forEach((item) => {
      const targetType = getTargetTypeFromCatalog(item.itemType);
      if (targetType && item.id !== undefined && item.name) {
        names.set(getCreatorLinkItemKey(targetType, item.id), item.name);
      }
    });
    return names;
  }, [data]);
}
