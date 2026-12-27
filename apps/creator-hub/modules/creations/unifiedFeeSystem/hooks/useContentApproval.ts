import { useQuery } from '@tanstack/react-query';
import type {
  ApprovalContentType,
  ContentApprovalResponse,
} from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { getClientErrorStatus, shouldRetryAgreementList } from './useSelectableLicenseAgreements';

export const contentApprovalQueryKey = 'contentLicensingApiClient/getContentApproval';

export const getContentApprovalQueryKey = (
  accountId: string,
  contentType: ApprovalContentType,
  contentId: string,
) => [contentApprovalQueryKey, accountId, contentType, contentId] as const;

export interface UseContentApprovalParams {
  accountId: string;
  contentType: ApprovalContentType;
  contentId: string;
  enabled: boolean;
}

/**
 * Fetches the newest IP holder content approval for an unpublished marketplace asset or bundle.
 * "No approval exists" comes back as a 204 and resolves to `null`. Every error status, 404
 * included, is a real failure: a 404 here means the route itself wasn't found, and treating it as
 * "no approval" would hide a broken setup behind the normal unlinked state.
 */
export function useContentApproval({
  accountId,
  contentType,
  contentId,
  enabled,
}: UseContentApprovalParams) {
  const trimmedAccountId = accountId.trim();
  const trimmedContentId = contentId.trim();
  const isQueryEnabled = enabled && trimmedAccountId !== '' && trimmedContentId !== '';

  const query = useQuery<ContentApprovalResponse | null>({
    queryKey: getContentApprovalQueryKey(trimmedAccountId, contentType, trimmedContentId),
    enabled: isQueryEnabled,
    retry: shouldRetryAgreementList,
    queryFn: () =>
      contentLicensingClient.getContentApproval(trimmedAccountId, contentType, trimmedContentId),
  });

  // Expose query.isLoading (isPending && isFetching in React Query v5) — never isPending alone,
  // because a disabled query (e.g. a creator with 0 agreements -> empty accountId) stays
  // isPending: true forever.
  return {
    approval: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    errorStatus: query.isError ? getClientErrorStatus(query.error) : undefined,
    refetch: query.refetch,
  };
}

export type UseContentApprovalResult = ReturnType<typeof useContentApproval>;
