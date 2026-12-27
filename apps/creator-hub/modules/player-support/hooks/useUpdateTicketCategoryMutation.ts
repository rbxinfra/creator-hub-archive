import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import creatorCommunicationApi, {
  type GetTicketAsCreatorResponse,
  type SearchCreatorTicketsResponse,
  type TicketCategory,
  type UpdateTicketCategoryAsCreatorResponse,
} from '@modules/clients/creatorCommunication';
import { getPlayerSupportTicketDetailQueryKey } from '../queryKeys';
import useIdempotencyKey, { idempotentRetryConfig } from './useIdempotencyKey';

export interface UseUpdateTicketCategoryMutationParams {
  universeId: number;
  ticketId: string;
  onError?: (error: unknown) => void;
}

const PLAYER_SUPPORT_QUERY_CATEGORY_INDEX = 5;

const useUpdateTicketCategoryMutation = ({
  universeId,
  ticketId,
  onError,
}: UseUpdateTicketCategoryMutationParams): UseMutationResult<
  UpdateTicketCategoryAsCreatorResponse,
  unknown,
  TicketCategory
> => {
  const queryClient = useQueryClient();
  const idempotencyKey = useIdempotencyKey('update-ticket-category');

  return useMutation({
    ...idempotentRetryConfig,
    mutationFn: (category) =>
      creatorCommunicationApi.v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdCategoryPatch(
        {
          creatorTicketId: ticketId,
          v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdCategoryPatchRequest: {
            creatorTicketId: ticketId,
            universeId,
            category,
            idempotencyKey: idempotencyKey.ensure(),
          },
        },
      ),
    onSuccess: ({ category }) => {
      if (!category) {
        return;
      }

      const updateTime = new Date().toISOString();

      queryClient.setQueryData<GetTicketAsCreatorResponse>(
        getPlayerSupportTicketDetailQueryKey(ticketId),
        (cached) => {
          if (!cached?.creatorTicket?.summary) {
            return cached;
          }
          return {
            ...cached,
            creatorTicket: {
              ...cached.creatorTicket,
              summary: {
                ...cached.creatorTicket.summary,
                category,
                updateTime,
              },
            },
          };
        },
      );

      queryClient
        .getQueriesData<SearchCreatorTicketsResponse>({ queryKey: ['playerSupportTickets'] })
        .forEach(([queryKey, cached]) => {
          if (!cached?.creatorTicketSummaries) {
            return;
          }

          const categoryFilter = queryKey[PLAYER_SUPPORT_QUERY_CATEGORY_INDEX];
          queryClient.setQueryData<SearchCreatorTicketsResponse>(queryKey, {
            ...cached,
            creatorTicketSummaries: cached.creatorTicketSummaries.flatMap((ticket) => {
              if (ticket.creatorTicketId !== ticketId) {
                return [ticket];
              }
              if (categoryFilter && categoryFilter !== category) {
                return [];
              }
              return [{ ...ticket, category, updateTime }];
            }),
          });
        });

      void queryClient.invalidateQueries({
        queryKey: ['playerSupportTickets'],
        refetchType: 'none',
      });
    },
    onError,
    onSettled: idempotencyKey.reset,
  });
};

export default useUpdateTicketCategoryMutation;
