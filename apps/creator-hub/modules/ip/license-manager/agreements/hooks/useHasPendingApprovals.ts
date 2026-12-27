import { useQuery } from '@tanstack/react-query';
import { ApprovalStatus } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';

const PAGE_SIZE = 100;

export interface AgreementApprovalScope {
  accountId: string;
  agreementId: string;
}

async function hasPendingApprovals(
  { accountId, agreementId }: AgreementApprovalScope,
  signal: AbortSignal,
) {
  const seenTokens = new Set<string>();
  let pageToken: string | undefined;
  do {
    signal.throwIfAborted();
    // The IP holder endpoint filters after scanning an account page. An empty page
    // with a continuation token does not mean this agreement has no pending items.
    const page = await contentLicensingClient.listIphApprovals(
      { accountId, agreementId, statuses: ApprovalStatus.Pending, pageSize: PAGE_SIZE, pageToken },
      signal,
    );
    if (
      page.approvals?.some(
        (row) =>
          row.status === ApprovalStatus.Pending &&
          row.accountId?.toLowerCase() === accountId.toLowerCase() &&
          row.agreementId?.toLowerCase() === agreementId.toLowerCase(),
      )
    ) {
      return true;
    }
    pageToken = page.nextPageToken || undefined;
    if (pageToken) {
      if (seenTokens.has(pageToken)) {
        throw new Error('Repeated approval page token');
      }
      seenTokens.add(pageToken);
    }
  } while (pageToken);
  return false;
}

export const useHasPendingApprovals = (scope: AgreementApprovalScope, enabled: boolean) =>
  useQuery({
    queryKey: ['iph-agreement-pending-approvals', scope.accountId, scope.agreementId],
    queryFn: ({ signal }) => hasPendingApprovals(scope, signal),
    enabled,
    // Recheck when returning from the review queue after a decision.
    gcTime: 0,
    retry: false,
  });
