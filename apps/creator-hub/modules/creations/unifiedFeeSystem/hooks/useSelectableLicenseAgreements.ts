import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  CreatorType,
  HydratedListAgreementResponse,
  ListHydratedAgreementsResponse,
} from '@rbx/client-content-licensing-api/v1';
import { AgreementStatus, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { StatusCodes } from '@rbx/core';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { getErrorStatus } from '@modules/clients/utils/errorHelpers';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import listAll from '@modules/clients/utils/listAll';

export const listAgreementsByCreatorKey = 'contentLicensingApiClient/listAgreementsByCreator';

// The creator-facing endpoint only supports a single status filter, so both eligibility and
// relevance are resolved on the client from one unfiltered fetch (same precedent as
// useGetCreatorAgreementsByStatus). "Quota remaining" is intentionally not applied to
// eligibility: Content Licensing exposes no quota concept yet (tracked as a CL follow-up).
const ELIGIBLE_STATUSES: ReadonlySet<AgreementStatus> = new Set([
  AgreementStatus.Active,
  AgreementStatus.Accepted,
]);

// Broader than ELIGIBLE_STATUSES: also keeps Expired/Terminated agreements around (but not
// selectable in the dropdown) so useAgreementById can still resolve/display an already-
// licensed item's agreement after it lapses (UCP-1793/UCP-1794 read path).
const RELEVANT_STATUSES: ReadonlySet<AgreementStatus> = new Set([
  AgreementStatus.Active,
  AgreementStatus.Accepted,
  AgreementStatus.Expired,
  AgreementStatus.Terminated,
]);

// Use a generous page size and follow `nextPageToken` so creators with many agreements
// (across all license types and statuses) still resolve agreements on later pages.
const PAGE_SIZE = 100;
const RETRIABLE_FAILURE_COUNT = 2;
const RETRIABLE_STATUS_CODES: ReadonlySet<number> = new Set([
  StatusCodes.BAD_GATEWAY,
  StatusCodes.GATEWAY_TIMEOUT,
  StatusCodes.REQUEST_TIMEOUT,
  StatusCodes.INTERNAL_SERVER_ERROR,
  StatusCodes.SERVICE_UNAVAILABLE,
]);

class RepeatedPageTokenError extends Error {
  constructor() {
    super('Creator agreement pagination returned a repeated page token');
    this.name = 'RepeatedPageTokenError';
  }
}

/**
 * Extracts an HTTP status code from both OpenAPI-generated `ResponseError` instances
 * (where `status` lives on `error.response`) and plain `Response` / `{ status }` errors.
 */
export function getClientErrorStatus(error: unknown): number | undefined {
  const responseStatus = getResponseFromError(error)?.status;
  return typeof responseStatus === 'number' ? responseStatus : getErrorStatus(error);
}

/**
 * Retries transient HTTP failures (408/5xx) and transport errors with no HTTP status up to twice,
 * while failing fast on 4xx responses and repeated pagination tokens.
 */
export function shouldRetryAgreementList(failureCount: number, error: unknown): boolean {
  if (failureCount >= RETRIABLE_FAILURE_COUNT || error instanceof RepeatedPageTokenError) {
    return false;
  }
  const status = getClientErrorStatus(error);
  return status == null || RETRIABLE_STATUS_CODES.has(status);
}

export function isRelevantAgreement(agreement: HydratedListAgreementResponse): boolean {
  return (
    agreement.id != null &&
    agreement.id !== '' &&
    agreement.status != null &&
    RELEVANT_STATUSES.has(agreement.status) &&
    agreement.license?.licenseType === LicenseType.MarketplaceSale
  );
}

export function isSelectableAgreement(agreement: HydratedListAgreementResponse): boolean {
  return (
    isRelevantAgreement(agreement) &&
    agreement.status != null &&
    ELIGIBLE_STATUSES.has(agreement.status)
  );
}

export interface UseSelectableLicenseAgreementsParams {
  creatorType: CreatorType;
  creatorId: string;
  enabled: boolean;
}

/**
 * Fetches every page of `listAgreementsByCreator` until `nextPageToken` is empty (throwing on
 * repeated tokens instead of caching a truncated list) so approvals and linked agreements on
 * later pages still resolve.
 */
export async function fetchAllCreatorAgreements(
  creatorType: CreatorType,
  creatorId: string,
): Promise<ListHydratedAgreementsResponse> {
  const seenPageTokens = new Set<string>();
  const agreements = await listAll({
    api: (pageToken) =>
      contentLicensingClient.listAgreementsByCreator(creatorType, creatorId, PAGE_SIZE, pageToken),
    getItems: (response) => response?.agreements ?? [],
    getPageToken: (response) => {
      const token = response?.nextPageToken?.trim();
      if (!token) {
        return undefined;
      }
      if (seenPageTokens.has(token)) {
        throw new RepeatedPageTokenError();
      }
      seenPageTokens.add(token);
      return token;
    },
  });

  return { agreements, nextPageToken: '' };
}

/**
 * Fetches the creator's IP licensing agreements and narrows them to the ones eligible to
 * attach to a marketplace item, for the license picker on the Configure page.
 */
export function useSelectableLicenseAgreements({
  creatorType,
  creatorId,
  enabled,
}: UseSelectableLicenseAgreementsParams) {
  const query = useQuery({
    queryKey: [listAgreementsByCreatorKey, creatorType, creatorId],
    enabled: enabled && creatorId !== '',
    retry: shouldRetryAgreementList,
    queryFn: () => fetchAllCreatorAgreements(creatorType, creatorId),
  });

  const relevantAgreements: HydratedListAgreementResponse[] = useMemo(
    () => (query.data?.agreements ?? []).filter(isRelevantAgreement),
    [query.data],
  );

  const agreements: HydratedListAgreementResponse[] = useMemo(
    () => relevantAgreements.filter(isSelectableAgreement),
    [relevantAgreements],
  );

  const targetAccountId = useMemo(() => {
    for (const agreement of query.data?.agreements ?? []) {
      const candidate = agreement.targetAccountId?.trim();
      if (candidate) {
        return candidate;
      }
    }
    return '';
  }, [query.data]);

  // Return only the fields consumers need rather than spreading the query result, which
  // would subscribe consumers to every query state change (oxlint no-rest-destructuring).
  return {
    agreements,
    relevantAgreements,
    targetAccountId,
    isPending: query.isPending,
    isLoading: query.isLoading,
    isError: query.isError,
    initialErrorStatus: query.isLoadingError ? getClientErrorStatus(query.error) : undefined,
    refetch: query.refetch,
  };
}

export type UseSelectableLicenseAgreementsResult = ReturnType<
  typeof useSelectableLicenseAgreements
>;
