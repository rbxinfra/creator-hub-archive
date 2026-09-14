import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  CreatorType,
  HydratedListAgreementResponse,
} from '@rbx/client-content-licensing-api/v1';
import { AgreementStatus, LicenseType } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';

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

// Marketplace-sale agreements per creator are few; a single generous page covers them.
// If a creator ever exceeds this, pagination would need to be added (CL follow-up).
const PAGE_SIZE = 100;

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
    queryFn: () =>
      contentLicensingClient.listAgreementsByCreator(creatorType, creatorId, PAGE_SIZE),
  });

  const agreements: HydratedListAgreementResponse[] = useMemo(
    () => (query.data?.agreements ?? []).filter(isSelectableAgreement),
    [query.data],
  );

  // Return only the fields the picker needs rather than spreading the query result, which
  // would subscribe consumers to every query state change (oxlint no-rest-destructuring).
  return {
    agreements,
    isPending: query.isPending,
  };
}

export type UseSelectableLicenseAgreementsResult = ReturnType<
  typeof useSelectableLicenseAgreements
>;

export default useSelectableLicenseAgreements;
