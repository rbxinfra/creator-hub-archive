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
};

export type TAudienceReachReviewBannerCopy = {
  heading: string;
  description: string;
};

type TAudienceReachV3Copy = {
  checklistHeading: string;
  checklistDescription: string;
  reviewBanner?: TAudienceReachReviewBannerCopy;
  requirements: TAudienceReachRequirementCopy[];
};

const useAudienceReachV3Copy = ({
  publicationState,
  reviewState,
  requirements,
}: TAudienceReachV3Props): TAudienceReachV3Copy => {
  const intl = useTranslation();
  const { translateWithNamespace } = intl;
  const { locale } = useLocalization();
  // Captured once so the refund-eligible copy doesn't flip between renders.
  const [renderedAt] = useState(() => Date.now());
  const { tPendingTranslation, tPendingHtmlTranslation } = useTranslationWrapper(intl);
  const formatNumber = (value: number): string => value.toLocaleString(locale ?? 'en-us');
  const formatDate = (value: Date): string =>
    value.toLocaleDateString(locale ?? 'en-us', {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

  let identityCopy: TAudienceReachRequirementCopy;
  switch (requirements.identityVerification.variant) {
    case 'Age':
      identityCopy = {
        id: 'IdentityVerification',
        title: tPendingTranslation(
          'Verify age',
          'Audience reach checklist requirement title for an owner who must complete an age check.',
          translationKey('Heading.V3.VerifyAge', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          'Complete an age check using your camera.',
          'Audience reach checklist description for camera-based age verification.',
          translationKey('Description.V3.VerifyAge', TranslationNamespace.AudienceReach),
        ),
        status: requirements.identityVerification.status,
        onSelect: requirements.identityVerification.onSelect,
      };
      break;
    case 'OwnerIdentity':
      identityCopy = {
        id: 'IdentityVerification',
        title: tPendingTranslation(
          'Verify owner identity',
          'Audience reach checklist requirement title shown to a non-owner group member.',
          translationKey('Heading.V3.VerifyOwnerIdentity', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          'Ask your group owner to verify their identity.',
          'Audience reach checklist description asking a non-owner group member to have the owner verify their identity.',
          translationKey('Description.V3.VerifyOwnerIdentity', TranslationNamespace.AudienceReach),
        ),
        infoTooltip: tPendingTranslation(
          'Publishing rules require the owner of the game or group to verify their identity.',
          'Info tooltip explaining why the owner identity verification checklist item is required.',
          translationKey(
            'Description.V3.OwnerIdentityInfoTooltip',
            TranslationNamespace.AudienceReach,
          ),
        ),
        infoTooltipLabel: tPendingTranslation(
          'About owner identity verification',
          'Accessible label for the info button next to the owner identity verification description.',
          translationKey('Label.V3.OwnerIdentityInfoTooltip', TranslationNamespace.AudienceReach),
        ),
        status: requirements.identityVerification.status,
        onSelect: requirements.identityVerification.onSelect,
      };
      break;
    case 'Identity':
    default:
      identityCopy = {
        id: 'IdentityVerification',
        title: tPendingTranslation(
          'Verify identity',
          'Audience reach checklist requirement title for government ID verification.',
          translationKey('Heading.V3.VerifyIdentity', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          "Confirm you're a real person using a government ID.",
          'Audience reach checklist description for government ID verification.',
          translationKey('Description.V3.VerifyIdentity', TranslationNamespace.AudienceReach),
        ),
        status: requirements.identityVerification.status,
        onSelect: requirements.identityVerification.onSelect,
      };
      break;
  }

  const twoStepVerificationCopy: TAudienceReachRequirementCopy = {
    id: 'TwoStepVerification',
    title: tPendingTranslation(
      'Turn on 2-step verification',
      'Audience reach checklist title for the account security requirement.',
      translationKey('Heading.V3.TwoStepVerification', TranslationNamespace.AudienceReach),
    ),
    description:
      requirements.twoStepVerification.variant === 'GroupOwner'
        ? tPendingTranslation(
            'Ask your group owner to turn on 2-step verification.',
            'Audience reach checklist description shown to a non-owner group member.',
            translationKey('Description.V3.GroupOwnerTwoStep', TranslationNamespace.AudienceReach),
          )
        : tPendingTranslation(
            'Protect your game and account from hackers.',
            'Audience reach checklist description for turning on 2-step verification.',
            translationKey(
              'Description.V3.TwoStepVerification',
              TranslationNamespace.AudienceReach,
            ),
          ),
    status: requirements.twoStepVerification.status,
    onSelect: requirements.twoStepVerification.onSelect,
  };

  const contentRatingCopy: TAudienceReachRequirementCopy =
    requirements.contentRating.status === 'Complete'
      ? {
          id: 'ContentRating',
          title: tPendingTranslation(
            'Review content rating',
            'Audience reach checklist title when the content rating questionnaire is complete.',
            translationKey('Heading.V3.ReviewContentRating', TranslationNamespace.AudienceReach),
          ),
          description: tPendingTranslation(
            'Review your answers and see your ratings by region.',
            'Audience reach checklist description when the content rating questionnaire is complete.',
            translationKey(
              'Description.V3.ReviewContentRating',
              TranslationNamespace.AudienceReach,
            ),
          ),
          infoTooltip: tPendingTranslation(
            "If you change your answers, we'll check your content rating again. This may change who can play.",
            'Info tooltip explaining that editing completed content rating questionnaire answers can change who can play.',
            translationKey(
              'Description.V3.ContentRatingInfoTooltip',
              TranslationNamespace.AudienceReach,
            ),
          ),
          infoTooltipLabel: tPendingTranslation(
            'About content rating changes',
            'Accessible label for the info button next to the completed content rating description.',
            translationKey('Label.V3.ContentRatingInfoTooltip', TranslationNamespace.AudienceReach),
          ),
          status: 'Complete',
          onSelect: requirements.contentRating.onSelect,
        }
      : {
          id: 'ContentRating',
          title: tPendingTranslation(
            'Complete the content rating questionnaire',
            'Audience reach checklist title for the content rating requirement.',
            translationKey('Heading.V3.ContentRating', TranslationNamespace.AudienceReach),
          ),
          description: tPendingTranslation(
            'Answer questions about your game to get a content rating. This rating affects which ages and regions can play.',
            'Audience reach checklist description for completing the content rating questionnaire.',
            translationKey('Description.V3.ContentRating', TranslationNamespace.AudienceReach),
          ),
          status: 'Incomplete',
          onSelect: requirements.contentRating.onSelect,
        };

  const hepFooter = requirements.highlyEngagedPlayers.updatedAt
    ? tPendingTranslation(
        '{count} players • Updated {date}',
        'Highly engaged player count and the date it was last updated, shown below the checklist item description.',
        translationKey('Label.V3.HepCountAsOf', TranslationNamespace.AudienceReach),
        {
          count: formatNumber(requirements.highlyEngagedPlayers.count),
          date: formatDate(requirements.highlyEngagedPlayers.updatedAt),
        },
      )
    : tPendingTranslation(
        '{count} players',
        'Highly engaged player count when no update date is available, shown below the checklist item description.',
        translationKey('Label.V3.HepCount', TranslationNamespace.AudienceReach),
        { count: formatNumber(requirements.highlyEngagedPlayers.count) },
      );

  const hepMaintainDescription = tPendingTranslation(
    'To keep reaching players under 16, your game needs to keep at least 25 highly engaged players.',
    'Audience reach checklist description after the Kids & Select review is complete.',
    translationKey('Description.V3.HepReviewComplete', TranslationNamespace.AudienceReach),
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
          ? tPendingTranslation(
              'Ask for a refund of the expedited review fee',
              'Audience reach checklist title for an expedited review once its fee is eligible for a refund.',
              translationKey(
                'Heading.V3.HepExpeditedRefundAvailable',
                TranslationNamespace.AudienceReach,
              ),
            )
          : tPendingTranslation(
              'Paid the expedited review fee',
              'Audience reach checklist title after the creator paid for an expedited Kids & Select review.',
              translationKey('Heading.V3.HepReviewExpedited', TranslationNamespace.AudienceReach),
            ),
        description: isRefundEligible
          ? tPendingTranslation(
              'You can ask for a refund of the expedited review fee now. To keep reaching players under 16, your game needs to keep at least 25 highly engaged players.',
              'Audience reach checklist description for an expedited review once its fee is eligible for a refund.',
              translationKey(
                'Description.V3.HepExpeditedRefundAvailable',
                TranslationNamespace.AudienceReach,
              ),
            )
          : tPendingTranslation(
              'You can ask for a refund of the expedited review fee after 90 days. To keep reaching players under 16, your game needs to keep at least 25 highly engaged players.',
              'Audience reach checklist description for an expedited review before its fee is eligible for a refund.',
              translationKey('Description.V3.ExpeditedReview', TranslationNamespace.AudienceReach),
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
        title: tPendingTranslation(
          'Reached 250 highly engaged players',
          'Audience reach checklist title when the game reached the highly engaged player threshold.',
          translationKey('Heading.V3.HepComplete', TranslationNamespace.AudienceReach),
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
        title: tPendingTranslation(
          '250 highly engaged players waived',
          'Audience reach checklist title when the game is exempt from the Kids & Select review.',
          translationKey('Heading.V3.HepExempt', TranslationNamespace.AudienceReach),
        ),
        footer: tPendingTranslation(
          "You don't need to meet this requirement based on your account.",
          'Audience reach checklist footer explaining that the account is exempt from the highly engaged players requirement.',
          translationKey('Description.V3.HepExempt', TranslationNamespace.AudienceReach),
        ),
        status: 'Complete',
        onSelect: requirements.highlyEngagedPlayers.onSelect,
      };
      break;
    case 'AtRisk':
      highlyEngagedPlayersCopy = {
        id: 'HighlyEngagedPlayers',
        title: tPendingTranslation(
          'Keep at least 25 highly engaged players',
          'Audience reach checklist warning title when engagement is below its maintenance threshold.',
          translationKey('Heading.V3.HepAtRisk', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          'To keep reaching players under 16, your game needs more highly engaged players.',
          'Audience reach checklist warning description when engagement is below its maintenance threshold.',
          translationKey('Description.V3.HepBelowMinimum', TranslationNamespace.AudienceReach),
        ),
        footer: hepFooter,
        status: 'Warning',
        onSelect: requirements.highlyEngagedPlayers.onSelect,
      };
      break;
    case 'Incomplete':
    default:
      highlyEngagedPlayersCopy = {
        id: 'HighlyEngagedPlayers',
        title: tPendingTranslation(
          'Reach 250 highly engaged players',
          'Audience reach checklist title for the Kids & Select review requirement.',
          translationKey('Heading.V3.HepIncomplete', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          'To reach players under 16, we review data from highly engaged players to confirm your game is appropriate. You can pay a refundable fee to speed up the review.',
          'Audience reach checklist description for the Kids & Select review requirement.',
          translationKey('Description.V3.HighlyEngagedPlayers', TranslationNamespace.AudienceReach),
        ),
        footer: hepFooter,
        infoTooltip: tPendingHtmlTranslation(
          "Highly engaged players are players who've spent a lot of time on Roblox and have a history of playing and making purchases. {linkStart}View details{linkEnd}",
          'Info tooltip for the Kids & Select review checklist item; the link opens the Kids & Select documentation.',
          translationKey('Description.V3.HepInfoTooltip', TranslationNamespace.AudienceReach),
          [{ opening: 'linkStart', closing: 'linkEnd', content: KidsAndSelectDocsLink }],
        ),
        infoTooltipLabel: tPendingTranslation(
          'About highly engaged players',
          'Accessible label for the info button next to the Kids & Select review description.',
          translationKey('Label.V3.HepInfoTooltip', TranslationNamespace.AudienceReach),
        ),
        status: 'Incomplete',
        onSelect: requirements.highlyEngagedPlayers.onSelect,
      };
      break;
  }

  const publishingFeeTitle = tPendingTranslation(
    'Pay the Kids & Select publishing fee',
    'Audience reach checklist title for the refundable publishing fee before it is paid.',
    translationKey('Heading.V3.PublishingFee', TranslationNamespace.AudienceReach),
  );

  const publishingFeeWaivedTitle = tPendingTranslation(
    'Kids & Select publishing fee waived',
    'Audience reach checklist title when the refundable publishing fee is waived.',
    translationKey('Heading.V3.PublishingFeeWaived', TranslationNamespace.AudienceReach),
  );

  let publishingFeeCopy: TAudienceReachRequirementCopy;
  switch (requirements.publishingFee.state) {
    case 'WaivedByPlus':
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: publishingFeeWaivedTitle,
        description: tPendingTranslation(
          "You don't need to pay this fee because you're a Roblox Plus subscriber.",
          'Audience reach checklist description when Roblox Plus waives the publishing fee.',
          translationKey('Description.V3.FeeWaivedByPlus', TranslationNamespace.AudienceReach),
        ),
        status: 'Complete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
    case 'WaivedByExpeditedReview':
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: publishingFeeWaivedTitle,
        description: tPendingTranslation(
          "You don't need to pay this fee because you paid the expedited review fee.",
          'Audience reach checklist description when an expedited review waives the publishing fee.',
          translationKey('Description.V3.FeeWaivedByExpedited', TranslationNamespace.AudienceReach),
        ),
        status: 'Complete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
    case 'Paid': {
      const refundDate = requirements.publishingFee.refundDate;
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: tPendingTranslation(
          'Paid the Kids & Select publishing fee',
          'Audience reach checklist title after the creator paid the refundable publishing fee.',
          translationKey('Heading.V3.PublishingFeePaid', TranslationNamespace.AudienceReach),
        ),
        description: refundDate
          ? tPendingTranslation(
              'Your publishing fee will be refunded on {date}.',
              'Audience reach checklist description for a paid publishing fee with its refund date.',
              translationKey('Description.V3.FeePaid', TranslationNamespace.AudienceReach),
              { date: formatDate(refundDate) },
            )
          : tPendingTranslation(
              'Your publishing fee will be refunded after 90 days.',
              'Audience reach checklist description for a paid publishing fee before its refund date is known.',
              translationKey('Description.V3.FeePaidNoDate', TranslationNamespace.AudienceReach),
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
        title: tPendingTranslation(
          'Kids & Select publishing fee refunded',
          'Audience reach checklist title after the refundable publishing fee was refunded.',
          translationKey('Heading.V3.PublishingFeeRefunded', TranslationNamespace.AudienceReach),
        ),
        description: refundDate
          ? tPendingTranslation(
              'Your publishing fee was refunded on {date}.',
              'Audience reach checklist description for a refunded publishing fee with its refund date.',
              translationKey('Description.V3.FeeRefunded', TranslationNamespace.AudienceReach),
              { date: formatDate(refundDate) },
            )
          : tPendingTranslation(
              'Your publishing fee has been refunded.',
              'Audience reach checklist description for a refunded publishing fee.',
              translationKey(
                'Description.V3.FeeRefundedNoDate',
                TranslationNamespace.AudienceReach,
              ),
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
        description: tPendingTranslation(
          'Every game needs to pay this refundable 1,000 Robux fee to reach players under 16.',
          'Audience reach checklist description when the publishing fee is required.',
          translationKey('Description.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
        status: 'Incomplete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
  }

  const isPlaytest = publicationState === 'Playtest';

  let reviewBanner: TAudienceReachReviewBannerCopy | undefined;
  if (reviewState === 'ExpeditedComplete') {
    reviewBanner = {
      heading: translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Heading.V3.FinalReviewComplete',
      ),
      description: translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Description.V3.ExpeditedReviewComplete',
      ),
    };
  } else if (reviewState === 'Pending' || reviewState === 'ExpeditedPending') {
    reviewBanner = {
      heading: translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Heading.V3.FinalReviewInProgress',
      ),
      description: translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Description.V3.FinalReviewInProgress',
      ),
    };
  }

  return {
    reviewBanner,
    checklistHeading: isPlaytest
      ? tPendingTranslation(
          'Get ready to reach more players',
          'Audience reach checklist heading for an experience in playtest.',
          translationKey('Heading.V3.PrepareToMaximizeReach', TranslationNamespace.AudienceReach),
        )
      : tPendingTranslation(
          'Reach more players',
          'Audience reach checklist heading for a public experience.',
          translationKey('Heading.V3.MaximizeReach', TranslationNamespace.AudienceReach),
        ),
    checklistDescription: isPlaytest
      ? tPendingTranslation(
          "To reach players under 16 and in more regions, you'll need to finish these steps after you publish your game on Roblox. You can start now.",
          'Description below the Audience Reach requirements checklist heading for an experience in playtest.',
          translationKey('Description.V3.ChecklistPlaytest', TranslationNamespace.AudienceReach),
        )
      : tPendingTranslation(
          'Complete these steps to open your game to younger players and more regions.',
          'Description below the Audience Reach requirements checklist heading for a public experience.',
          translationKey('Description.V3.Checklist', TranslationNamespace.AudienceReach),
        ),
    requirements: [
      identityCopy,
      twoStepVerificationCopy,
      contentRatingCopy,
      highlyEngagedPlayersCopy,
      publishingFeeCopy,
    ],
  };
};

export default useAudienceReachV3Copy;
