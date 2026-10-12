import { useCallback, useMemo } from 'react';
import type { CreatorEarningsBucket } from '@rbx/client-content-licensing-api/v1';
import type { TUser } from '@modules/authentication/types';
import CreatorType from '@modules/miscellaneous/common/enums/Creator';
import type Creator from '@modules/miscellaneous/common/interfaces/Creator';
import { CreatorLicenseRequestFailureOperation } from '../utils/creatorLicenseRequestFailure';
import { toLicenseOwnerGroup } from '../utils/toLicenseOwnerGroup';
import useGetEligibleLicenseOwners, {
  isEligibleLicenseOwner,
  type EligibleLicenseOwnerFailure,
  type LicenseOwnerCandidateKey,
} from './useGetEligibleLicenseOwners';
import { useGetUsersGroupRolesV2 } from './useGetGroupsDetails';
import useGetOwnedGroups from './useGetOwnedGroups';

interface UseApplyAsLicenseOwnersParams {
  user: TUser | null | undefined;
  selectedCreator: Creator | null;
  minimumEarningsBucket: CreatorEarningsBucket | undefined;
  hasMinimumEarningsRequirement: boolean;
}

const useApplyAsLicenseOwners = ({
  user,
  selectedCreator,
  minimumEarningsBucket,
  hasMinimumEarningsRequirement,
}: UseApplyAsLicenseOwnersParams) => {
  const {
    data: groupMemberships,
    isPending: isGroupsPending,
    error: groupsError,
    refetch: refetchGroups,
  } = useGetUsersGroupRolesV2({
    userId: user?.id,
  });

  const memberGroups = useMemo(
    () => groupMemberships?.data?.map(toLicenseOwnerGroup) ?? [],
    [groupMemberships],
  );
  const groupIds = useMemo(() => memberGroups.map((group) => group.id), [memberGroups]);
  const {
    data: ownedGroupIds,
    isLoading: isOwnershipLoading,
    error: ownershipError,
    refetch: refetchOwnership,
  } = useGetOwnedGroups({
    userId: user?.id,
    groupIds,
    enabled: !isGroupsPending,
  });
  const ownedGroups = useMemo(() => {
    const ownedIds = new Set(ownedGroupIds ?? []);
    return memberGroups.filter((group) => ownedIds.has(group.id));
  }, [memberGroups, ownedGroupIds]);

  const ownerCandidates = useMemo(
    () => [
      ...(user?.id == null
        ? []
        : [
            {
              creatorId: user.id,
              creatorName: user.name,
              creatorType: CreatorType.User,
            },
          ]),
      ...ownedGroups.map((group) => ({
        creatorId: group.id,
        creatorName: group.name,
        creatorType: CreatorType.Group,
      })),
    ],
    [ownedGroups, user],
  );
  const candidateKeys = useMemo(
    (): LicenseOwnerCandidateKey[] =>
      ownerCandidates.map(({ creatorId, creatorType }) => ({ creatorId, creatorType })),
    [ownerCandidates],
  );
  const {
    data: eligibleLicenseOwners,
    isPending: isEligibilityPending,
    error: eligibilityError,
    refetch: refetchEligibility,
  } = useGetEligibleLicenseOwners({
    candidates: candidateKeys,
    minimumEarningsBucket,
    enabled: hasMinimumEarningsRequirement && !isGroupsPending && !isOwnershipLoading,
  });

  const eligibleCreators = useMemo(
    () =>
      hasMinimumEarningsRequirement
        ? ownerCandidates.filter((candidate) =>
            isEligibleLicenseOwner(candidate, eligibleLicenseOwners?.eligibleCandidates),
          )
        : ownerCandidates,
    [eligibleLicenseOwners?.eligibleCandidates, hasMinimumEarningsRequirement, ownerCandidates],
  );
  const currentCreator =
    eligibleCreators.find(
      (candidate) =>
        selectedCreator != null &&
        candidate.creatorId === selectedCreator.creatorId &&
        candidate.creatorType === selectedCreator.creatorType,
    ) ?? eligibleCreators[0];
  const authenticatedUser = eligibleCreators.some(
    (candidate) => candidate.creatorType === CreatorType.User,
  )
    ? (user ?? null)
    : null;
  const groups = useMemo(() => {
    const eligibleGroupIds = new Set(
      eligibleCreators
        .filter((candidate) => candidate.creatorType === CreatorType.Group)
        .map((candidate) => candidate.creatorId),
    );
    return ownedGroups.filter((group) => eligibleGroupIds.has(group.id));
  }, [eligibleCreators, ownedGroups]);

  const refetch = useCallback(() => {
    void Promise.all([refetchGroups(), refetchOwnership(), refetchEligibility()]);
  }, [refetchEligibility, refetchGroups, refetchOwnership]);

  const error = groupsError ?? ownershipError ?? eligibilityError;
  let errorOperation: CreatorLicenseRequestFailureOperation | null = null;
  if (groupsError) {
    errorOperation = CreatorLicenseRequestFailureOperation.LoadGroupRoles;
  } else if (ownershipError) {
    errorOperation = CreatorLicenseRequestFailureOperation.LoadGroupOwnership;
  } else if (eligibilityError) {
    errorOperation = CreatorLicenseRequestFailureOperation.CheckMarketplaceEarnings;
  }
  const earningsPartialFailure: EligibleLicenseOwnerFailure | null =
    error == null ? (eligibleLicenseOwners?.partialFailure ?? null) : null;

  return {
    authenticatedUser,
    groups,
    currentCreator,
    isPending:
      isGroupsPending ||
      isOwnershipLoading ||
      user?.id == null ||
      (hasMinimumEarningsRequirement && isEligibilityPending),
    error,
    errorOperation,
    earningsPartialFailure,
    refetch,
  };
};

export default useApplyAsLicenseOwners;
