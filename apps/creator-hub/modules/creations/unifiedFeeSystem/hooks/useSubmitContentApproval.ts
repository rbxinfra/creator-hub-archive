import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  ApprovalContentType,
  ContentApprovalResponse,
} from '@rbx/client-content-licensing-api/v1';
import { ApprovalStatus } from '@rbx/client-content-licensing-api/v1';
import { StatusCodes } from '@rbx/core';
import contentLicensingClient from '@modules/clients/contentLicensing';
import type { ApprovalCollectibleListingSubmission } from '../helper/approvalContentBodyMapper';
import { toApprovalResponseCollectibleListing } from '../helper/approvalContentBodyMapper';
import { getContentApprovalQueryKey } from './useContentApproval';
import { getClientErrorStatus } from './useSelectableLicenseAgreements';

/**
 * Transport errors (no HTTP status), 408 Request Timeout, and 5xx server errors are ambiguous:
 * the licensing service may have created the Pending approval before failing its activity write
 * or before the response reached the client.
 */
export function isAmbiguousSubmitApprovalError(error: unknown, parsedStatus?: number): boolean {
  const status = parsedStatus ?? getClientErrorStatus(error);
  return status == null || status === StatusCodes.REQUEST_TIMEOUT || status >= 500;
}

export interface SubmitContentApprovalParams {
  accountId: string;
  agreementId: string;
  contentType: ApprovalContentType;
  contentId: string;
  collectibleListing: ApprovalCollectibleListingSubmission;
}

/**
 * Submits an unpublished asset or bundle for IP holder approval under a license agreement.
 * Because the HTTP endpoint uses unkeyed replay (which only deduplicates while the latest
 * approval is Pending or Approved), ambiguous transport/408/5xx failures keep reconciliation
 * strictly read-only: this hook checks `GET` to sync the React Query cache and never replays
 * the POST automatically (preventing a race where an IP holder rejects or the creator cancels
 * between `GET` and a replay POST). If `GET` confirms a Pending approval for the same agreement,
 * the mutation resolves with that server record; terminal states (Rejected/Cancelled), Approved,
 * missing approvals, mismatched agreements, or failed `GET` calls rethrow so the creator must
 * explicitly resubmit.
 */
export function useSubmitContentApproval() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      accountId,
      agreementId,
      contentType,
      contentId,
      collectibleListing,
    }: SubmitContentApprovalParams): Promise<ContentApprovalResponse | null> => {
      const requestBody = {
        contentType,
        contentId,
        collectibleListing,
      };

      try {
        await contentLicensingClient.submitForApproval(accountId, agreementId, requestBody);
        return null;
      } catch (submitError) {
        if (!isAmbiguousSubmitApprovalError(submitError)) {
          throw submitError;
        }

        const trimmedAccountId = accountId.trim();
        const trimmedAgreementId = agreementId.trim();
        const trimmedContentId = contentId.trim();
        const queryKey = getContentApprovalQueryKey(
          trimmedAccountId,
          contentType,
          trimmedContentId,
        );

        let reconciledApproval: ContentApprovalResponse | null;
        try {
          reconciledApproval = await contentLicensingClient.getContentApproval(
            trimmedAccountId,
            contentType,
            trimmedContentId,
          );
        } catch {
          throw submitError;
        }

        queryClient.setQueryData<ContentApprovalResponse | null>(queryKey, reconciledApproval);

        if (
          reconciledApproval?.status === ApprovalStatus.Pending &&
          reconciledApproval.agreementId?.trim() === trimmedAgreementId
        ) {
          return reconciledApproval;
        }

        throw submitError;
      }
    },
    retry: false,
    onSuccess: (reconciledApproval, variables) => {
      const trimmedAccountId = variables.accountId.trim();
      const trimmedAgreementId = variables.agreementId.trim();
      const trimmedContentId = variables.contentId.trim();
      const queryKey = getContentApprovalQueryKey(
        trimmedAccountId,
        variables.contentType,
        trimmedContentId,
      );

      queryClient.setQueryData<ContentApprovalResponse | null>(
        queryKey,
        reconciledApproval ?? {
          id: null,
          agreementId: trimmedAgreementId,
          contentType: variables.contentType,
          contentId: trimmedContentId,
          accountId: null,
          targetAccountId: trimmedAccountId,
          status: ApprovalStatus.Pending,
          collectibleListing: toApprovalResponseCollectibleListing(variables.collectibleListing),
        },
      );

      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error, variables) => {
      const status = getClientErrorStatus(error);
      if (status === StatusCodes.CONFLICT || isAmbiguousSubmitApprovalError(error, status)) {
        const trimmedAccountId = variables.accountId.trim();
        const trimmedContentId = variables.contentId.trim();
        const queryKey = getContentApprovalQueryKey(
          trimmedAccountId,
          variables.contentType,
          trimmedContentId,
        );

        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
