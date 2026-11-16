import {
  AgeBracketEnum,
  AudienceReachNoticeKeyEnum,
  CreatorEligibilityEnum,
  CreatorTierEnum,
  HighlyEngagedPlayersStatusEnum,
  PublishingFeeStatusEnum,
  UniverseAudienceReachEnum,
} from '@rbx/client-core-content-api/v1';
import type { TPublishingAudienceReach } from '@rbx/creator-publishing/Publishing';
import { parseAudienceReachUtcDate } from '../../utils/parseAudienceReachUtcDate';
import type {
  TAudienceReachRequirementStatus,
  TAudienceReachReviewState,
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
  ExpediteReview: 'ExpediteReview',
  ExpediteReviewOwnerOnly: 'ExpediteReviewOwnerOnly',
  EnrollAllowlist: 'EnrollAllowlist',
  RefundExpeditedFee: 'RefundExpeditedFee',
  PayPublishingFee: 'PayPublishingFee',
} as const;

export type TAudienceReachDestination =
  (typeof AudienceReachDestination)[keyof typeof AudienceReachDestination];

export type TMapAudienceReachRequirementsInput = {
  eligibility: readonly CreatorEligibilityEnum[];
  ageBracket?: AgeBracketEnum;
  /** Acting user is not the experience owner (user-owned or group-owned). */
  isNotExperienceOwner: boolean;
  universeCreatorTier: CreatorTierEnum | undefined;
  reach: TPublishingAudienceReach;
  /**
   * Rated "Content May Vary" through the simplified flow. Audience reach counts that as rated, but
   * the creator still has to finish the full questionnaire.
   */
  isContentMayVary: boolean;
  /** Epoch milliseconds, compared with the expedited fee's refund date. */
  now: number;
};

type TRequirementDestination = {
  destination?: TAudienceReachDestination;
};

export type TAudienceReachNoticesModel = {
  reviewState?: TAudienceReachReviewState;
  isRestricted: boolean;
  isDiscoveryBlocked: boolean;
  isPublishingTierAtRisk: boolean;
};

export type TAudienceReachRequirementsModel = TAudienceReachNoticesModel & {
  isAges18Plus: boolean;
  identityVerification: TIdentityVerificationRequirement & TRequirementDestination;
  twoStepVerification: TTwoStepVerificationRequirement & TRequirementDestination;
  contentRating: {
    status: 'Incomplete' | 'Complete';
    destination: TAudienceReachDestination;
  };
  highlyEngagedPlayers: THighlyEngagedPlayersRequirement & TRequirementDestination;
  publishingFee: TPublishingFeeRequirement & TRequirementDestination;
};

const mapReviewState = (
  noticeKeys: Set<AudienceReachNoticeKeyEnum>,
): TAudienceReachReviewState | undefined => {
  if (noticeKeys.has(AudienceReachNoticeKeyEnum.ExpeditedCompleted)) {
    return 'ExpeditedComplete';
  }
  if (noticeKeys.has(AudienceReachNoticeKeyEnum.ExpeditedPending)) {
    return 'ExpeditedPending';
  }
  if (noticeKeys.has(AudienceReachNoticeKeyEnum.UnderReview)) {
    return 'Pending';
  }
  return undefined;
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

  // Only the owner can verify, so there's nowhere useful to send a non-owner collaborator.
  if (input.isNotExperienceOwner) {
    const isComplete = input.universeCreatorTier === CreatorTierEnum.Everyone;
    return {
      variant: 'OwnerIdentity',
      status: requirementStatus(isComplete),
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
  if (input.isNotExperienceOwner) {
    const isComplete = input.universeCreatorTier === CreatorTierEnum.Everyone;
    return {
      variant: 'GroupOwner',
      status: requirementStatus(isComplete),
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
 * core-content reports NotApplicable whenever the engagement threshold doesn't apply. Being unrated,
 * rated Content May Vary, private, rated 16+, or restricted is temporary (the creator can rate,
 * finish the questionnaire, publish, re-rate, or lift the restriction on the game), so the review
 * is still ahead of them. Only a Select N/A game will never need it.
 */
const isEngagementThresholdPending = (
  reach: TPublishingAudienceReach,
  noticeKeys: Set<AudienceReachNoticeKeyEnum>,
  isContentMayVary: boolean,
): boolean =>
  reach.contentMaturity.isUnrated ||
  isContentMayVary ||
  reach.universeAudienceReach === UniverseAudienceReachEnum.Private ||
  reach.contentMaturity.minimumAge >= KIDS_AND_SELECT_MAXIMUM_MINIMUM_AGE ||
  noticeKeys.has(AudienceReachNoticeKeyEnum.Restricted);

const isRated16Plus = (reach: TPublishingAudienceReach, isContentMayVary: boolean): boolean =>
  !isContentMayVary &&
  !reach.contentMaturity.isUnrated &&
  reach.contentMaturity.minimumAge >= KIDS_AND_SELECT_MAXIMUM_MINIMUM_AGE;

const mapHighlyEngagedPlayers = (
  reach: TPublishingAudienceReach,
  noticeKeys: Set<AudienceReachNoticeKeyEnum>,
  now: number,
  isContentMayVary: boolean,
): TAudienceReachRequirementsModel['highlyEngagedPlayers'] => {
  const expeditedFee = reach.expeditedPublishingFee;
  // Only a paid fee can be refunded, so other statuses get neither the refund copy nor the action.
  const refundEligibleAt =
    expeditedFee.status === PublishingFeeStatusEnum.Paid
      ? toDate(expeditedFee.refundAvailableAt)
      : undefined;
  // Matches v2: allowlist self-enrollment replaces the paid expedite upsell when both would apply.
  const canEnrollAllowlist = noticeKeys.has(AudienceReachNoticeKeyEnum.AllowlistSelfEnrollment);
  const hasExpeditedUpsell = noticeKeys.has(AudienceReachNoticeKeyEnum.ExpeditedUpsell);
  // A simplified rating is stored as rated Moderate with no ExpeditedUpsell notice, so Content May
  // Vary still has to open the same expedite destination an unrated upsell would.
  const canExpedite =
    (hasExpeditedUpsell || isContentMayVary) && expeditedFee.canPay && !canEnrollAllowlist;
  const isOwnerOnlyExpedite =
    (hasExpeditedUpsell || isContentMayVary) && !expeditedFee.canPay && !canEnrollAllowlist;
  const isExpedited =
    expeditedFee.status === PublishingFeeStatusEnum.Paid ||
    noticeKeys.has(AudienceReachNoticeKeyEnum.ExpeditedPending) ||
    noticeKeys.has(AudienceReachNoticeKeyEnum.ExpeditedCompleted);
  const players = reach.highlyEngagedPlayers;
  // Status lags the count on the row. Promotion runs hourly.
  const countMeetsTrigger =
    !isRated16Plus(reach, isContentMayVary) &&
    players.thresholdTrigger > 0 &&
    (players.engagedPlayersCount ?? 0) >= players.thresholdTrigger;
  let state: THighlyEngagedPlayersRequirement['state'];
  let destination: TAudienceReachDestination | undefined;

  if (isExpedited) {
    state = 'ExpeditedReview';
    if (
      expeditedFee.canPay &&
      refundEligibleAt !== undefined &&
      refundEligibleAt.getTime() <= now
    ) {
      destination = AudienceReachDestination.RefundExpeditedFee;
    }
  } else if (noticeKeys.has(AudienceReachNoticeKeyEnum.ThresholdAtRisk)) {
    state = 'AtRisk';
  } else if (
    players.status === HighlyEngagedPlayersStatusEnum.Exempt ||
    (players.status === HighlyEngagedPlayersStatusEnum.NotApplicable &&
      !isEngagementThresholdPending(reach, noticeKeys, isContentMayVary))
  ) {
    state = 'Exempt';
  } else if (players.status === HighlyEngagedPlayersStatusEnum.Eligible || countMeetsTrigger) {
    state = 'Complete';
  } else {
    state = 'Incomplete';
    if (canEnrollAllowlist) {
      destination = AudienceReachDestination.EnrollAllowlist;
    } else if (canExpedite) {
      destination = AudienceReachDestination.ExpediteReview;
    } else if (isOwnerOnlyExpedite) {
      destination = AudienceReachDestination.ExpediteReviewOwnerOnly;
    }
  }

  return {
    state,
    incompleteOffer:
      destination === AudienceReachDestination.EnrollAllowlist
        ? 'Allowlist'
        : destination === AudienceReachDestination.ExpediteReview
          ? 'Expedite'
          : undefined,
    ...(isRated16Plus(reach, isContentMayVary)
      ? { isRated16Plus: true, minimumAge: reach.contentMaturity.minimumAge }
      : {}),
    count: players.engagedPlayersCount ?? 0,
    thresholdTrigger: players.thresholdTrigger,
    thresholdReset: players.thresholdReset,
    updatedAt: parseAudienceReachUtcDate(players.updatedAt),
    refundEligibleAt: state === 'ExpeditedReview' ? refundEligibleAt : undefined,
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
      return { state: 'Exempt' };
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

const getNoticeKeys = (reach: TPublishingAudienceReach) =>
  new Set((reach.notices ?? []).map((notice) => notice.key));

export const mapAudienceReachNotices = (
  reach: TPublishingAudienceReach,
): TAudienceReachNoticesModel => {
  const noticeKeys = getNoticeKeys(reach);

  return {
    reviewState: mapReviewState(noticeKeys),
    isRestricted: noticeKeys.has(AudienceReachNoticeKeyEnum.Restricted),
    isDiscoveryBlocked: noticeKeys.has(AudienceReachNoticeKeyEnum.DiscoveryBlocked),
    isPublishingTierAtRisk: noticeKeys.has(AudienceReachNoticeKeyEnum.PublishingTierAtRisk),
  };
};

// 18+ games can never reach players under 16, so Kids & Select steps don't apply to them.
const ADULT_MINIMUM_AGE = 18;

export const mapAudienceReachRequirements = (
  input: TMapAudienceReachRequirementsInput,
): TAudienceReachRequirementsModel => {
  const noticeKeys = getNoticeKeys(input.reach);

  return {
    ...mapAudienceReachNotices(input.reach),
    isAges18Plus:
      !input.reach.contentMaturity.isUnrated &&
      input.reach.contentMaturity.minimumAge >= ADULT_MINIMUM_AGE,
    identityVerification: mapIdentityVerification(input),
    twoStepVerification: mapTwoStepVerification(input),
    contentRating: {
      status:
        input.reach.contentMaturity.isUnrated || input.isContentMayVary ? 'Incomplete' : 'Complete',
      destination: AudienceReachDestination.Questionnaire,
    },
    highlyEngagedPlayers: mapHighlyEngagedPlayers(
      input.reach,
      noticeKeys,
      input.now,
      input.isContentMayVary,
    ),
    publishingFee: mapPublishingFee(input),
  };
};
