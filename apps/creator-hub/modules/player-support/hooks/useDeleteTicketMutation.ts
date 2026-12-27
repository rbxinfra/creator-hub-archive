import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import creatorCommunicationApi, {
  type DeleteCreatorTicketResponse,
} from '@modules/clients/creatorCommunication';
import { applySpamChangeToTicketCaches, PlayerSupportSpamChange } from '../utils/spamTicketCache';
import useIdempotencyKey, { idempotentRetryConfig } from './useIdempotencyKey';

export interface UseDeleteTicketMutationParams {
  universeId: number;
  ticketId: string;
  onSuccess?: (response: DeleteCreatorTicketResponse) => void;
  onError?: (error: unknown) => void;
}

/** Deletes a single ticket. The backend only accepts tickets marked as potential spam. */
const useDeleteTicketMutation = ({
  universeId,
  ticketId,
  onSuccess,
  onError,
}: UseDeleteTicketMutationParams): UseMutationResult<
  DeleteCreatorTicketResponse,
  unknown,
  void
> => {
  const queryClient = useQueryClient();
  const idempotencyKey = useIdempotencyKey('delete-ticket');

  return useMutation({
    ...idempotentRetryConfig,
    mutationFn: () =>
      creatorCommunicationApi.v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdDeletePost(
        {
          creatorTicketId: ticketId,
          v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdDeletePostRequest: {
            creatorTicketId: ticketId,
            universeId,
            idempotencyKey: idempotencyKey.ensure(),
          },
        },
      ),
    onSuccess: (response) => {
      applySpamChangeToTicketCaches(queryClient, [ticketId], PlayerSupportSpamChange.Deleted);
      onSuccess?.(response);
    },
    onError,
    onSettled: idempotencyKey.reset,
  });
};

export default useDeleteTicketMutation;
