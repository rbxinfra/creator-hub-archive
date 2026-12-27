import type { QueryClient } from '@tanstack/react-query';
import type {
  CreatorTicket,
  GetTicketAsCreatorResponse,
} from '@modules/clients/creatorCommunication';
import { getPlayerSupportTicketDetailQueryKey } from '../queryKeys';
import isTicketHidden from './isTicketHidden';

export const updateTicketDetailCache = (
  queryClient: QueryClient,
  ticketId: string,
  ticket: CreatorTicket,
) => {
  queryClient.setQueryData<GetTicketAsCreatorResponse>(
    getPlayerSupportTicketDetailQueryKey(ticketId),
    (cached) => {
      const summary = cached?.creatorTicket?.summary;
      // A late mutation must not undo a newer redaction or access denial.
      if (cached && (!cached.creatorTicket || isTicketHidden(summary))) {
        return cached;
      }
      return { creatorTicket: ticket };
    },
  );
};
