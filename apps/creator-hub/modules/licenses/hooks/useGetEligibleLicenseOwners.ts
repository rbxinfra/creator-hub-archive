import { useQuery } from '@tanstack/react-query';
import {
  CreatorType as LicensingCreatorType,
  type CreatorEarningsBucket,
} from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import CreatorType from '@modules/miscellaneous/common/enums/Creator';
import { isMarketplaceEarningsEligible } from '../utils/isMarketplaceEarningsEligible';

export type LicenseOwnerCandidateKey = {
  creatorId: number;
  creatorType: CreatorType;
};

export type EligibleLicenseOwnerFailure = {
  error: unknown;
  creatorId: number;
  creatorType: CreatorType;
};

export type EligibleLicenseOwnersResult = {
  eligibleCandidates: LicenseOwnerCandidateKey[];
  partialFailure: EligibleLicenseOwnerFailure | null;
};

const STALE_TIME_MS = 5 * 60_000;
/** Earnings are checked one creator at a time, so waves keep owners of many groups from flooding the endpoint. */
const MAX_CONCURRENT_ELIGIBILITY_REQUESTS = 5;

const getEligibleLicenseOwnersQueryKey = (
  minimumEarningsBucket: CreatorEarningsBucket | undefined,
  candidates: LicenseOwnerCandidateKey[],
) =>
  [
    'contentLicensingApiClient/getEligibleLicenseOwners',
    minimumEarningsBucket,
    candidates,
  ] as const;

interface UseGetEligibleLicenseOwnersParams {
  candidates: LicenseOwnerCandidateKey[];
  minimumEarningsBucket: CreatorEarningsBucket | undefined;
  enabled?: boolean;
}

function toLicensingCreatorType(creatorType: CreatorType): LicensingCreatorType {
  switch (creatorType) {
    case CreatorType.User:
      return LicensingCreatorType.User;
    case CreatorType.Group:
      return LicensingCreatorType.Group;
    default: {
      const exhaustiveCreatorType: never = creatorType;
      return exhaustiveCreatorType;
    }
  }
}

function isSameCandidate(left: LicenseOwnerCandidateKey, right: LicenseOwnerCandidateKey): boolean {
  return left.creatorId === right.creatorId && left.creatorType === right.creatorType;
}

const useGetEligibleLicenseOwners = ({
  candidates,
  minimumEarningsBucket,
  enabled = true,
}: UseGetEligibleLicenseOwnersParams) => {
  return useQuery({
    queryKey: getEligibleLicenseOwnersQueryKey(minimumEarningsBucket, candidates),
    queryFn: async (): Promise<EligibleLicenseOwnersResult> => {
      const eligibleCandidates: LicenseOwnerCandidateKey[] = [];
      const failures: EligibleLicenseOwnerFailure[] = [];

      for (let index = 0; index < candidates.length; index += MAX_CONCURRENT_ELIGIBILITY_REQUESTS) {
        const wave = candidates.slice(index, index + MAX_CONCURRENT_ELIGIBILITY_REQUESTS);
        const waveResults = await Promise.allSettled(
          wave.map(async (candidate) => {
            const response = await contentLicensingClient.getMarketplaceEarningsBucket(
              toLicensingCreatorType(candidate.creatorType),
              String(candidate.creatorId),
            );
            return isMarketplaceEarningsEligible(
              response.creatorEarningsBucket,
              minimumEarningsBucket,
            )
              ? { creatorId: candidate.creatorId, creatorType: candidate.creatorType }
              : null;
          }),
        );

        waveResults.forEach((waveResult, waveIndex) => {
          const candidate = wave[waveIndex];
          if (candidate == null) {
            return;
          }
          if (waveResult.status === 'rejected') {
            failures.push({
              error: waveResult.reason,
              creatorId: candidate.creatorId,
              creatorType: candidate.creatorType,
            });
          } else if (waveResult.value != null) {
            eligibleCandidates.push(waveResult.value);
          }
        });
      }

      // A single throttled response should not discard the accounts that did resolve, but an empty
      // eligibility list reads as "none of your accounts qualify" and dead-ends the step. When no
      // account resolved as eligible, a failed check may be hiding one that does, so surface a
      // retryable error instead.
      const partialFailure = failures[0] ?? null;
      if (partialFailure != null && eligibleCandidates.length === 0) {
        throw partialFailure.error;
      }

      return {
        eligibleCandidates,
        partialFailure: eligibleCandidates.length > 0 ? partialFailure : null,
      };
    },
    enabled: enabled && candidates.length > 0,
    staleTime: STALE_TIME_MS,
  });
};

export function isEligibleLicenseOwner(
  candidate: LicenseOwnerCandidateKey,
  eligibleKeys: LicenseOwnerCandidateKey[] | undefined,
): boolean {
  return (eligibleKeys ?? []).some((eligibleKey) => isSameCandidate(candidate, eligibleKey));
}

export default useGetEligibleLicenseOwners;
