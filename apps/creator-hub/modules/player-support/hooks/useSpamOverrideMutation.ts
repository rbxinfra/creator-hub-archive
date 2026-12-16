import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import creatorCommunicationApi, {
  CreatorSpamOverrideAction,
  type UpdateCreatorSpamOverrideResponse,
} from '@modules/clients/creatorCommunication';
import { applySpamChangeToTicketCaches, PlayerSupportSpamChange } from '../utils/spamTicketCache';
import useIdempotencyKey, { idempotentRetryConfig } from './useIdempotencyKey';

export interface UseSpamOverrideMutationParams {
  universeId: number;
  ticketId: string;
  onSuccess?: (
    response: UpdateCreatorSpamOverrideResponse,
    action: CreatorSpamOverrideAction,
  ) => void;
  onError?: (error: unknown) => void;
}

/** Marks a single ticket as spam or not spam. */
const useSpamOverrideMutation = ({
  universeId,
  ticketId,
  onSuccess,
  onError,
}: UseSpamOverrideMutationParams): UseMutationResult<
  UpdateCreatorSpamOverrideResponse,
  unknown,
  CreatorSpamOverrideAction
> => {
  const queryClient = useQueryClient();
  const idempotencyKey = useIdempotencyKey('spam-override');

  return useMutation({
    ...idempotentRetryConfig,
    mutationFn: (action) =>
      creatorCommunicationApi.v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdSpamOverridePatch(
        {
          creatorTicketId: ticketId,
          v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdSpamOverridePatchRequest: {
            creatorTicketId: ticketId,
            universeId,
            action,
            idempotencyKey: idempotencyKey.ensure(),
          },
        },
      ),
    onSuccess: (response, action) => {
      applySpamChangeToTicketCaches(
        queryClient,
        [ticketId],
        action === CreatorSpamOverrideAction.MarkAsSpam
          ? PlayerSupportSpamChange.MarkedAsSpam
          : PlayerSupportSpamChange.MarkedAsNotSpam,
      );
      onSuccess?.(response, action);
    },
    onError,
    onSettled: idempotencyKey.reset,
  });
};

export default useSpamOverrideMutation;
