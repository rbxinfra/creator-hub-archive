import type { ReactNode } from 'react';
import { useState } from 'react';
import { useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import KidsAndSelectDocsLink from '../components/KidsAndSelectDocsLink';
import type {
  TAudienceReachRequirementStatus,
  TAudienceReachV3Props,
} from '../types/audienceReachV3';

export type TAudienceReachRequirementCopy = {
  id:
    | 'GameDetails'
    | 'IdentityVerification'
    | 'ContentRating'
    | 'HighlyEngagedPlayers'
    | 'PublishingFee'
    | 'TwoStepVerification';
  title: string;
  description?: string;
  metadata?: string;
  /** Secondary line rendered below the description. */
  footer?: string;
  /** Interactive content for an info button rendered after the description. */
  infoTooltip?: ReactNode;
  infoTooltipLabel?: string;
  status: TAudienceReachRequirementStatus;
  onSelect?: VoidFunction;
  isDisabled?: boolean;
};

type TAudienceReachV3Copy = {
  checklistHeading: string;
  checklistDescription: string;
  requirements: TAudienceReachRequirementCopy[];
  /** Shared note under disabled 18+ rows (HEP + fee). */
  unavailableNote?: string;
};

const useAudienceReachV3Copy = ({
  publicationState,
  isAges18Plus = false,
  requirements,
}: TAudienceReachV3Props): TAudienceReachV3Copy => {
  const { translateWithNamespace, translateWithNamespaceHTML, tPendingTranslation } =
    useTranslationWrapper(useTranslation());
  const { locale } = useLocalization();
  // Captured once so the refund-eligible copy doesn't flip between renders.
  const [renderedAt] = useState(() => Date.now());
  const formatNumber = (value: number): string => value.toLocaleString(locale ?? 'en-us');
  const formatDate = (value: Date): string =>
    value.toLocaleDateString(locale ?? 'en-us', {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  const formatUpdatedAt = (value: Date): string =>
    value.toLocaleString(locale ?? 'en-us', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });

  let identityCopy: TAudienceReachRequirementCopy;
  switch (requirements.identityVerification.variant) {
    case 'Age':
      identityCopy = {
        id: 'IdentityVerification',
        title: translateWithNamespace(TranslationNamespace.AudienceReach, 'Heading.V3.VerifyAge'),
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.VerifyAge',
        ),
        status: requirements.identityVerification.status,
        onSelect: requirements.identityVerification.onSelect,
      };
      break;
    case 'OwnerIdentity':
      identityCopy = {
        id: 'IdentityVerification',
        title: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.V3.VerifyOwnerIdentity',
        ),
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.VerifyOwnerIdentity',
        ),
        infoTooltip: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.OwnerIdentityInfoTooltip',
        ),
        infoTooltipLabel: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Label.V3.OwnerIdentityInfoTooltip',
        ),
        status: requirements.identityVerification.status,
        onSelect: requirements.identityVerification.onSelect,
      };
      break;
    case 'Identity':
    default:
      identityCopy = {
        id: 'IdentityVerification',
        title: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.V3.VerifyIdentity',
        ),
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.VerifyIdentity',
        ),
        status: requirements.identityVerification.status,
        onSelect: requirements.identityVerification.onSelect,
      };
      break;
  }

  const twoStepVerificationCopy: TAudienceReachRequirementCopy = {
    id: 'TwoStepVerification',
    title: translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Heading.V3.TwoStepVerification',
    ),
    description:
      requirements.twoStepVerification.variant === 'GroupOwner'
        ? translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Description.V3.GroupOwnerTwoStep',
          )
        : translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Description.V3.TwoStepVerification',
          ),
    status: requirements.twoStepVerification.status,
    onSelect: requirements.twoStepVerification.onSelect,
  };

  const contentRatingCopy: TAudienceReachRequirementCopy =
    requirements.contentRating.status === 'Complete'
      ? {
          id: 'ContentRating',
          title: translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Heading.V3.ReviewContentRating',
          ),
          description: translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Description.V3.ReviewContentRating',
          ),
          infoTooltip: translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Description.V3.ContentRatingInfoTooltip',
          ),
          infoTooltipLabel: translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Label.V3.ContentRatingInfoTooltip',
          ),
          status: 'Complete',
          onSelect: requirements.contentRating.onSelect,
        }
      : {
          id: 'ContentRating',
          title: translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Heading.V3.ContentRating',
          ),
          description: translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Description.V3.ContentRating',
          ),
          status: 'Incomplete',
          onSelect: requirements.contentRating.onSelect,
        };

  const hepFooter = requirements.highlyEngagedPlayers.updatedAt
    ? translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.V3.HepCountAsOf', {
        count: formatNumber(requirements.highlyEngagedPlayers.count),
        date: formatUpdatedAt(requirements.highlyEngagedPlayers.updatedAt),
      })
    : translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.V3.HepCount', {
        count: formatNumber(requirements.highlyEngagedPlayers.count),
      });

  const hepTrigger = formatNumber(requirements.highlyEngagedPlayers.thresholdTrigger);
  const hepReset = formatNumber(requirements.highlyEngagedPlayers.thresholdReset);

  const hepMaintainDescription = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Description.V3.HepReviewCompleteCount',
    { count: hepReset },
  );

  let highlyEngagedPlayersCopy: TAudienceReachRequirementCopy;
  switch (requirements.highlyEngagedPlayers.state) {
    case 'ExpeditedReview': {
      const { refundEligibleAt } = requirements.highlyEngagedPlayers;
      const isRefundEligible =
        refundEligibleAt !== undefined && refundEligibleAt.getTime() <= renderedAt;
      highlyEngagedPlayersCopy = {
        id: 'HighlyEngagedPlayers',
        title: isRefundEligible
          ? translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Heading.V3.HepExpeditedRefundAvailable',
            )
          : translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Heading.V3.HepReviewExpedited',
            ),
        description: isRefundEligible
          ? translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.V3.HepExpeditedRefundCount',
              { count: hepReset },
            )
          : refundEligibleAt !== undefined
            ? translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Description.V3.ExpeditedReviewCount',
                { date: formatDate(refundEligibleAt), count: hepReset },
              )
            : tPendingTranslation(
                'An expedited review has been requested. Keep at least {count} highly engaged players to stay eligible.',
                'Audience reach checklist description when an expedited review has been requested but no refund-eligible date is available. {count} is the at-risk floor from core-content (thresholdReset).',
                translationKey(
                  'Description.V3.ExpeditedReviewNoDateCount',
                  TranslationNamespace.AudienceReach,
                ),
                { count: hepReset },
              ),
        footer: hepFooter,
        status: 'Complete',
        onSelect: requirements.highlyEngagedPlayers.onSelect,
      };
      break;
    }
    case 'Complete':
      highlyEngagedPlayersCopy = {
        id: 'HighlyEngagedPlayers',
        title: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.V3.HepCompleteCount',
          { count: hepTrigger },
        ),
        description: hepMaintainDescription,
        footer: hepFooter,
        status: 'Complete',
        onSelect: requirements.highlyEngagedPlayers.onSelect,
      };
      break;
    // Exempt games skip the engagement threshold, so neither the player count nor the maintenance
    // requirement applies to them. The footer explains why instead.
    case 'Exempt':
      highlyEngagedPlayersCopy = {
        id: 'HighlyEngagedPlayers',
        title: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.V3.HepExemptCount',
          { count: hepTrigger },
        ),
        footer: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.HepExempt',
        ),
        status: 'Complete',
        onSelect: requirements.highlyEngagedPlayers.onSelect,
      };
      break;
    case 'AtRisk':
      highlyEngagedPlayersCopy = {
        id: 'HighlyEngagedPlayers',
        title: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.V3.HepAtRiskCount',
          { count: hepReset },
        ),
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.HepBelowMinimumCount',
          { count: hepReset },
        ),
        footer: hepFooter,
        status: 'Warning',
        onSelect: requirements.highlyEngagedPlayers.onSelect,
      };
      break;
    case 'Incomplete':
    default:
      // A 16+ rating is why the fee is not offerable. HEP progress and the fee upsell do not apply.
      highlyEngagedPlayersCopy = requirements.highlyEngagedPlayers.isRated16Plus
        ? {
            id: 'HighlyEngagedPlayers',
            title: translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Heading.V3.NotEligibleForKidsAndSelect',
            ),
            description: translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.V3.NotEligibleForKidsAndSelect',
              { minimumAge: String(requirements.highlyEngagedPlayers.minimumAge) },
            ),
            status: 'Incomplete',
          }
        : {
            id: 'HighlyEngagedPlayers',
            title:
              requirements.highlyEngagedPlayers.incompleteOffer === 'Allowlist'
                ? translateWithNamespace(
                    TranslationNamespace.AudienceReach,
                    'Heading.EnrollForExpeditedOptional',
                  )
                : translateWithNamespace(
                    TranslationNamespace.AudienceReach,
                    'Heading.V3.HepIncompleteCount',
                    { count: hepTrigger },
                  ),
            description:
              requirements.highlyEngagedPlayers.incompleteOffer === 'Allowlist'
                ? translateWithNamespace(
                    TranslationNamespace.AudienceReach,
                    'Description.EnrollForExpeditedReview',
                  )
                : translateWithNamespace(
                    TranslationNamespace.AudienceReach,
                    'Description.V3.HighlyEngagedPlayers',
                  ),
            footer: hepFooter,
            infoTooltip: translateWithNamespaceHTML(
              TranslationNamespace.AudienceReach,
              'Description.V3.HepInfoTooltip',
              [{ opening: 'linkStart', closing: 'linkEnd', content: KidsAndSelectDocsLink }],
            ),
            infoTooltipLabel: translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Label.V3.HepInfoTooltip',
            ),
            status: 'Incomplete',
            onSelect: requirements.highlyEngagedPlayers.onSelect,
          };
      break;
  }

  const publishingFeeTitle = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Heading.V3.PublishingFee',
  );

  const publishingFeeWaivedTitle = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Heading.V3.PublishingFeeWaived',
  );

  let publishingFeeCopy: TAudienceReachRequirementCopy;
  switch (requirements.publishingFee.state) {
    case 'WaivedByPlus':
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: publishingFeeWaivedTitle,
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.FeeWaivedByPlus',
        ),
        status: 'Complete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
    case 'WaivedByExpeditedReview':
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: publishingFeeWaivedTitle,
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.FeeWaivedByExpedited',
        ),
        status: 'Complete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
    case 'Paid': {
      const refundDate = requirements.publishingFee.refundDate;
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.V3.PublishingFeePaid',
        ),
        description: refundDate
          ? translateWithNamespace(TranslationNamespace.AudienceReach, 'Description.V3.FeePaid', {
              date: formatDate(refundDate),
            })
          : translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.V3.FeePaidNoDate',
            ),
        status: 'Complete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
    }
    case 'Refunded': {
      const refundDate = requirements.publishingFee.refundDate;
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.V3.PublishingFeeRefunded',
        ),
        description: refundDate
          ? translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.V3.FeeRefunded',
              { date: formatDate(refundDate) },
            )
          : translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.V3.FeeRefundedNoDate',
            ),
        status: 'Complete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
    }
    case 'Exempt':
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: publishingFeeWaivedTitle,
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.PublishingFeeNotApplicable',
        ),
        status: 'Complete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
    case 'OwnerOnly':
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: publishingFeeTitle,
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.DepositOwnerOnly',
        ),
        status: 'Incomplete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
    case 'Incomplete':
    default:
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: publishingFeeTitle,
        description: translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.PublishingFee',
        ),
        status: 'Incomplete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
  }

  const isPlaytest = publicationState === 'Playtest';

  if (isAges18Plus) {
    const { refundEligibleAt, state } = requirements.highlyEngagedPlayers;
    const keepRefundAction =
      state === 'ExpeditedReview' &&
      refundEligibleAt !== undefined &&
      refundEligibleAt.getTime() <= renderedAt &&
      highlyEngagedPlayersCopy.onSelect !== undefined;
    highlyEngagedPlayersCopy = {
      ...highlyEngagedPlayersCopy,
      onSelect: keepRefundAction ? highlyEngagedPlayersCopy.onSelect : undefined,
      isDisabled: !keepRefundAction,
    };
    publishingFeeCopy = {
      ...publishingFeeCopy,
      onSelect: undefined,
      isDisabled: true,
    };
  }

  const gameDetails = requirements.gameDetails;
  const gameDetailsCopy: TAudienceReachRequirementCopy[] =
    gameDetails === undefined
      ? []
      : [
          {
            id: 'GameDetails',
            title: translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Heading.V3.ImproveGameDetails',
            ),
            description: translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.V3.ImproveGameDetails',
            ),
            status: gameDetails.status,
            onSelect: gameDetails.onSelect,
          },
        ];

  return {
    checklistHeading: isPlaytest
      ? translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.V3.PrepareToMaximizeReach',
        )
      : translateWithNamespace(TranslationNamespace.AudienceReach, 'Heading.V3.MaximizeReach'),
    checklistDescription: isPlaytest
      ? translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.V3.ChecklistPlaytest',
        )
      : translateWithNamespace(TranslationNamespace.AudienceReach, 'Description.V3.Checklist'),
    requirements: [
      ...gameDetailsCopy,
      identityCopy,
      twoStepVerificationCopy,
      contentRatingCopy,
      highlyEngagedPlayersCopy,
      publishingFeeCopy,
    ],
    ...(isAges18Plus
      ? {
          unavailableNote: translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Description.V3.CurrentlyUnavailableForMaturity',
          ),
        }
      : {}),
  };
};

export default useAudienceReachV3Copy;
