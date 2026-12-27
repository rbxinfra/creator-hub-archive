import {
  BulkManageCreatorTicketResultStatus,
  type BulkManageCreatorTicketsResponse,
} from '@modules/clients/creatorCommunication';

/** Older service builds omit the totals, so fall back to counting the per-ticket results. */
export const getBulkManageResultCounts = (
  response: BulkManageCreatorTicketsResponse,
): { succeededCount: number; failedCount: number } => ({
  succeededCount:
    response.succeededCount ??
    (response.results ?? []).filter(
      (result) => result.resultStatus === BulkManageCreatorTicketResultStatus.Succeeded,
    ).length,
  failedCount:
    response.failedCount ??
    (response.results ?? []).filter(
      (result) => result.resultStatus === BulkManageCreatorTicketResultStatus.Failed,
    ).length,
});
