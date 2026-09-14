import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { CreatorType } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { isRelevantAgreement, listAgreementsByCreatorKey } from './useSelectableLicenseAgreements';

// Marketplace-sale agreements per creator are few; a single generous page covers them
// (same rationale/value as useSelectableLicenseAgreements' PAGE_SIZE).
const PAGE_SIZE = 100;

// Overrides the app-wide retry: false default so a single transient failure doesn't leave
// this unresolved (and Save blocked) for the rest of the session.
const AGREEMENT_LOOKUP_RETRY_COUNT = 2;

export interface UseAgreementByIdParams {
  creatorType: CreatorType;
  creatorId: string;
  agreementId: string | undefined;
  enabled: boolean;
}

/**
 * Fetches a single hydrated agreement by ID, to hydrate the License Picker's selected
 * agreement from an already-licensed item's `collectibleDetails.licensingInfo.agreementId`.
 *
 * Goes through the creator-facing list endpoint (same call and query key as
 * useSelectableLicenseAgreements, so the two share a cache entry) rather than the by-ID get
 * endpoint: the latter takes a Content Licensing Rights account ID, not the raw Roblox
 * user/group ID this component has on hand, and 403s when given one.
 *
 * Resolves to any Relevant (Active/Accepted/Expired/Terminated) agreement, not just the
 * selectable ones offered as dropdown options — an already-licensed item can still point at
 * a lapsed agreement, and the picker needs to display it (locked).
 */
export function useAgreementById({
  creatorType,
  creatorId,
  agreementId,
  enabled,
}: UseAgreementByIdParams) {
  const query = useQuery({
    queryKey: [listAgreementsByCreatorKey, creatorType, creatorId],
    enabled: enabled && creatorId !== '' && agreementId != null && agreementId !== '',
    retry: AGREEMENT_LOOKUP_RETRY_COUNT,
    queryFn: () =>
      contentLicensingClient.listAgreementsByCreator(creatorType, creatorId, PAGE_SIZE),
  });

  const agreement = useMemo(
    () =>
      query.data?.agreements
        ?.filter(isRelevantAgreement)
        .find((candidate) => candidate.id === agreementId),
    [query.data, agreementId],
  );

  return {
    agreement,
    isPending: query.isPending,
  };
}

export type UseAgreementByIdResult = ReturnType<typeof useAgreementById>;

export default useAgreementById;
