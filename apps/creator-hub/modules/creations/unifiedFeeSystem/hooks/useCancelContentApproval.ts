import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  ApprovalContentType,
  ContentApprovalResponse,
} from '@rbx/client-content-licensing-api/v1';
import { ApprovalStatus } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { getContentApprovalQueryKey } from './useContentApproval';

export interface CancelContentApprovalParams {
  accountId: string;
  agreementId: string;
  approvalId: string;
  contentType: ApprovalContentType;
  contentId: string;
}

/**
 * Cancels a pending IP holder content approval.
 * Writes the returned cancelled approval into the `getContentApproval` React Query cache
 * immediately via `setQueryData` so fields unlock cleanly without waiting for a refetch,
 * and always invalidates the query on settle so failed cancels (e.g. 409 after the IP holder
 * already decided) refresh out of a stale Pending state.
 */
export function useCancelContentApproval() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ accountId, agreementId, approvalId }: CancelContentApprovalParams) =>
      contentLicensingClient.cancelApproval(accountId, agreementId, approvalId),
    onSuccess: (response, variables) => {
      const trimmedAccountId = variables.accountId.trim();
      const trimmedContentId = variables.contentId.trim();
      const queryKey = getContentApprovalQueryKey(
        trimmedAccountId,
        variables.contentType,
        trimmedContentId,
      );

      queryClient.setQueryData<ContentApprovalResponse | null>(queryKey, {
        id: response.id,
        agreementId: response.agreementId,
        contentType: response.contentType ?? variables.contentType,
        contentId: response.contentId ?? trimmedContentId,
        contentVersion: response.contentVersion ?? null,
        collectibleListing: null,
        accountId: response.accountId,
        targetAccountId: response.targetAccountId,
        status: response.status ?? ApprovalStatus.Cancelled,
        decisionNote: response.decisionNote ?? null,
        createdAtTime: response.createdAt,
        updatedAtTime: response.updatedAt,
      });
    },
    onSettled: (_data, _error, variables) => {
      const trimmedAccountId = variables.accountId.trim();
      const trimmedContentId = variables.contentId.trim();
      const queryKey = getContentApprovalQueryKey(
        trimmedAccountId,
        variables.contentType,
        trimmedContentId,
      );

      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
