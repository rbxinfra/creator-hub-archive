import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import creatorCommunicationApi, {
  type GetTicketAsCreatorResponse,
  type SearchCreatorTicketsResponse,
  type UpdateTicketAsCreatorResponse,
} from '@modules/clients/creatorCommunication';
import { getPlayerSupportTicketDetailQueryKey } from '../queryKeys';
import useIdempotencyKey, { idempotentRetryConfig } from './useIdempotencyKey';

export interface UseArchiveTicketMutationParams {
  ticketId: string;
  universeId: number;
  onSuccess?: (response: UpdateTicketAsCreatorResponse) => void;
  onError?: (error: unknown) => void;
}

const useArchiveTicketMutation = ({
  ticketId,
  universeId,
  onSuccess,
  onError,
}: UseArchiveTicketMutationParams): UseMutationResult<
  UpdateTicketAsCreatorResponse,
  unknown,
  void
> => {
  const queryClient = useQueryClient();
  const idempotencyKey = useIdempotencyKey('archive-ticket');

  return useMutation({
    ...idempotentRetryConfig,
    mutationFn: () =>
      creatorCommunicationApi.v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdPatch({
        creatorTicketId: ticketId,
        updateTicketAsCreatorRequest: {
          creatorTicketId: ticketId,
          universeId,
          idempotencyKey: idempotencyKey.ensure(),
        },
      }),
    onSuccess: (response) => {
      queryClient
        .getQueriesData<SearchCreatorTicketsResponse>({ queryKey: ['playerSupportTickets'] })
        .forEach(([queryKey, cached]) => {
          if (!cached?.creatorTicketSummaries) {
            return;
          }

          queryClient.setQueryData<SearchCreatorTicketsResponse>(queryKey, {
            ...cached,
            creatorTicketSummaries: cached.creatorTicketSummaries.filter(
              (ticket) => ticket.creatorTicketId !== ticketId,
            ),
          });
        });

      // The search index can lag behind the archive response. An immediate refetch
      // would resurrect the archived row from stale list data, so mark the caches
      // stale without refetching and let them refresh on the next visit.
      void queryClient.invalidateQueries({
        queryKey: ['playerSupportTickets'],
        refetchType: 'none',
      });
      if (response.creatorTicket) {
        queryClient.setQueryData<GetTicketAsCreatorResponse>(
          getPlayerSupportTicketDetailQueryKey(ticketId),
          { creatorTicket: response.creatorTicket },
        );
      }
      onSuccess?.(response);
    },
    onError,
    onSettled: idempotencyKey.reset,
  });
};

export default useArchiveTicketMutation;
