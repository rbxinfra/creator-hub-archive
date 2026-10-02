import {
  AgeBracketEnum,
  AudienceReachNoticeKeyEnum,
  CreatorEligibilityEnum,
  HighlyEngagedPlayersStatusEnum,
  PublishingFeeStatusEnum,
  UniverseAudienceReachEnum,
} from '@rbx/client-core-content-api/v1';
import type { TPublishingAudienceReach } from '@rbx/creator-publishing/Publishing';
import type {
  TAudienceReachRequirementStatus,
  THighlyEngagedPlayersRequirement,
  TIdentityVerificationRequirement,
  TPublishingFeeRequirement,
  TTwoStepVerificationRequirement,
} from '../types/audienceReachV3';

export const AudienceReachDestination = {
  IdVerification: 'IdVerification',
  AgeVerification: 'AgeVerification',
  ParentPermission: 'ParentPermission',
  PublishingPermissions: 'PublishingPermissions',
  AccountSecurity: 'AccountSecurity',
  Questionnaire: 'Questionnaire',
  EngagementDocs: 'EngagementDocs',
  PayPublishingFee: 'PayPublishingFee',
} as const;

export type TAudienceReachDestination =
  (typeof AudienceReachDestination)[keyof typeof AudienceReachDestination];

export type TMapAudienceReachRequirementsInput = {
  eligibility: readonly CreatorEligibilityEnum[];
  ageBracket?: AgeBracketEnum;
  isGroupMemberNotOwner: boolean;
  reach: TPublishingAudienceReach;
};

type TRequirementDestination = {
  destination?: TAudienceReachDestination;
};

export type TAudienceReachRequirementsModel = {
  identityVerification: TIdentityVerificationRequirement & TRequirementDestination;
  twoStepVerification: TTwoStepVerificationRequirement & TRequirementDestination;
  contentRating: {
    status: 'Incomplete' | 'Complete';
    destination: TAudienceReachDestination;
  };
  highlyEngagedPlayers: THighlyEngagedPlayersRequirement & TRequirementDestination;
  publishingFee: TPublishingFeeRequirement & TRequirementDestination;
};

const toDate = (value: Date | string | null | undefined): Date | undefined => {
  if (value == null) {
    return undefined;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const requirementStatus = (isComplete: boolean): TAudienceReachRequirementStatus =>
  isComplete ? 'Complete' : 'Incomplete';

const mapIdentityVerification = (
  input: TMapAudienceReachRequirementsInput,
): TAudienceReachRequirementsModel['identityVerification'] => {
  const hasEligibility = (eligibility: CreatorEligibilityEnum) =>
    input.eligibility.includes(eligibility);

  if (input.isGroupMemberNotOwner) {
    return {
      variant: 'OwnerIdentity',
      status: 'Incomplete',
      destination: AudienceReachDestination.PublishingPermissions,
    };
  }

  if (input.ageBracket === AgeBracketEnum.Under13) {
    const isComplete = hasEligibility(CreatorEligibilityEnum.AgeEstimationVerified);
    return {
      variant: 'Age',
      status: requirementStatus(isComplete),
      destination: isComplete ? undefined : AudienceReachDestination.ParentPermission,
    };
  }

  if (input.ageBracket === AgeBracketEnum.Between13And18) {
    const isComplete = hasEligibility(CreatorEligibilityEnum.AgeEstimationVerified);
    return {
      variant: 'Age',
      status: requirementStatus(isComplete),
      destination: isComplete ? undefined : AudienceReachDestination.AgeVerification,
    };
  }

  const isComplete = hasEligibility(CreatorEligibilityEnum.IdVerified);
  return {
    variant: 'Identity',
    status: requirementStatus(isComplete),
    destination: isComplete ? undefined : AudienceReachDestination.IdVerification,
  };
};

const mapTwoStepVerification = (
  input: TMapAudienceReachRequirementsInput,
): TAudienceReachRequirementsModel['twoStepVerification'] => {
  if (input.isGroupMemberNotOwner) {
    return {
      variant: 'GroupOwner',
      status: 'Incomplete',
      destination: AudienceReachDestination.PublishingPermissions,
    };
  }

  const isComplete = input.eligibility.includes(CreatorEligibilityEnum.Has2SvEnabled);
  return {
    variant: 'Self',
    status: requirementStatus(isComplete),
    destination: isComplete ? undefined : AudienceReachDestination.AccountSecurity,
  };
};

// Kids & Select reach is for players under 16, matching core-content's threshold check.
const KIDS_AND_SELECT_MAXIMUM_MINIMUM_AGE = 16;

/**
 * core-content reports NotApplicable whenever the engagement threshold doesn't apply. Being unrated
 * or private is temporary (the creator can rate or publish the game), so the review is still ahead
 * of them. A rated 16+, restricted, or Select N/A game will never need it.
 */
const isEngagementThresholdPending = (reach: TPublishingAudienceReach): boolean =>
  reach.contentMaturity.isUnrated ||
  (reach.universeAudienceReach === UniverseAudienceReachEnum.Private &&
    reach.contentMaturity.minimumAge < KIDS_AND_SELECT_MAXIMUM_MINIMUM_AGE);

const mapHighlyEngagedPlayers = (
  reach: TPublishingAudienceReach,
  noticeKeys: Set<AudienceReachNoticeKeyEnum>,
): TAudienceReachRequirementsModel['highlyEngagedPlayers'] => {
  const expeditedFee = reach.expeditedPublishingFee;
  const isExpedited =
    expeditedFee.status === PublishingFeeStatusEnum.Paid ||
    noticeKeys.has(AudienceReachNoticeKeyEnum.ExpeditedPending) ||
    noticeKeys.has(AudienceReachNoticeKeyEnum.ExpeditedCompleted);
  const players = reach.highlyEngagedPlayers;
  let state: THighlyEngagedPlayersRequirement['state'];
  let destination: TAudienceReachDestination | undefined;

  if (isExpedited) {
    state = 'ExpeditedReview';
  } else if (noticeKeys.has(AudienceReachNoticeKeyEnum.ThresholdAtRisk)) {
    state = 'AtRisk';
    destination = AudienceReachDestination.EngagementDocs;
  } else if (
    players.status === HighlyEngagedPlayersStatusEnum.Exempt ||
    (players.status === HighlyEngagedPlayersStatusEnum.NotApplicable &&
      !isEngagementThresholdPending(reach))
  ) {
    state = 'Exempt';
  } else if (players.status === HighlyEngagedPlayersStatusEnum.Eligible) {
    state = 'Complete';
  } else {
    state = 'Incomplete';
    destination = AudienceReachDestination.EngagementDocs;
  }

  return {
    state,
    count: players.engagedPlayersCount ?? 0,
    updatedAt: toDate(players.updatedAt),
    refundEligibleAt:
      state === 'ExpeditedReview' ? toDate(expeditedFee.refundAvailableAt) : undefined,
    destination,
  };
};

const mapPublishingFee = (
  input: TMapAudienceReachRequirementsInput,
): TAudienceReachRequirementsModel['publishingFee'] => {
  const fee = input.reach.refundablePublishingFee;
  const refundDate = toDate(fee.refundAvailableAt);

  // Only the experience owner can see or pay the fee, so its status is unknown here.
  if (!fee.canView) {
    return { state: 'OwnerOnly' };
  }

  switch (fee.status) {
    case PublishingFeeStatusEnum.Paid:
      return { state: 'Paid', refundDate };
    case PublishingFeeStatusEnum.Refunded:
      return { state: 'Refunded', refundDate: refundDate ?? toDate(fee.paidAt) };
    case PublishingFeeStatusEnum.Exempt:
      if (input.reach.expeditedPublishingFee.status === PublishingFeeStatusEnum.Paid) {
        return { state: 'WaivedByExpeditedReview' };
      }
      if (input.eligibility.includes(CreatorEligibilityEnum.HasActiveSubscription)) {
        return { state: 'WaivedByPlus' };
      }
      return {
        state: 'Exempt',
        destination: AudienceReachDestination.PublishingPermissions,
      };
    case PublishingFeeStatusEnum.NotSubmitted:
    case PublishingFeeStatusEnum.NotAvailable:
    default:
      return {
        state: 'Incomplete',
        destination: fee.canPay
          ? AudienceReachDestination.PayPublishingFee
          : AudienceReachDestination.PublishingPermissions,
      };
  }
};

export const mapAudienceReachRequirements = (
  input: TMapAudienceReachRequirementsInput,
): TAudienceReachRequirementsModel => {
  const noticeKeys = new Set((input.reach.notices ?? []).map((notice) => notice.key));

  return {
    identityVerification: mapIdentityVerification(input),
    twoStepVerification: mapTwoStepVerification(input),
    contentRating: {
      status: input.reach.contentMaturity.isUnrated ? 'Incomplete' : 'Complete',
      destination: AudienceReachDestination.Questionnaire,
    },
    highlyEngagedPlayers: mapHighlyEngagedPlayers(input.reach, noticeKeys),
    publishingFee: mapPublishingFee(input),
  };
};
