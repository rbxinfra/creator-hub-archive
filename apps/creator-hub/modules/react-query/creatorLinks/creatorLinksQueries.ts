import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateCreatorLinkParams,
  CreatorLinksClient,
  ListCreatorLinksParams,
} from '@modules/clients/creatorLinks';

/** Root key for all creator link queries. */
export const creatorLinksQueryKey = ['creator-links'] as const;

/** Key for a filtered link list. Exported so callers can invalidate it. */
export const getCreatorLinksListQueryKey = (params: Omit<ListCreatorLinksParams, 'pageToken'>) =>
  [...creatorLinksQueryKey, 'list', params] as const;

/** Key for one page of a filtered link list, outside the paged list. */
export const getCreatorLinksPageQueryKey = (params: ListCreatorLinksParams) =>
  [...creatorLinksQueryKey, 'list', 'page', params] as const;

/** Key for a single link. */
export const getCreatorLinkQueryKey = (linkId: string) =>
  [...creatorLinksQueryKey, 'detail', linkId] as const;

/** Pages through the owner's links (the signed-in user unless an owner is given). */
export function useCreatorLinksInfiniteQuery(
  creatorLinksClient: CreatorLinksClient,
  params: Omit<ListCreatorLinksParams, 'pageToken'>,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: getCreatorLinksListQueryKey(params),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => creatorLinksClient.listLinks({ ...params, pageToken: pageParam }),
    getNextPageParam: (lastPage) => lastPage.nextPageToken ?? undefined,
    enabled,
  });
}

export function useCreatorLinkQuery(
  creatorLinksClient: CreatorLinksClient,
  linkId: string,
  enabled = true,
) {
  return useQuery({
    queryKey: getCreatorLinkQueryKey(linkId),
    queryFn: () => creatorLinksClient.getLink(linkId),
    enabled,
  });
}

/** Mints a link (or returns the caller's matching active link) and refreshes link lists. */
export function useCreateCreatorLinkMutation(creatorLinksClient: CreatorLinksClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: CreateCreatorLinkParams) => creatorLinksClient.createLink(params),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...creatorLinksQueryKey, 'list'] }),
  });
}

/** Deactivates a link and refreshes the cached link and link lists. */
export function useDeleteCreatorLinkMutation(creatorLinksClient: CreatorLinksClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) => creatorLinksClient.deleteLink(linkId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: creatorLinksQueryKey }),
  });
}
