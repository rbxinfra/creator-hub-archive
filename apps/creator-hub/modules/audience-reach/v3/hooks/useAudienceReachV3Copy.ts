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

type TAudienceReachV3Copy = {
  checklistHeading: string;
  requirements: TAudienceReachRequirementCopy[];
};

const useAudienceReachV3Copy = ({
  publicationState,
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
          'Publishing rules require the experience owner or group owner account to be identity verified.',
          'Audience reach checklist description explaining that the owner must verify their identity.',
          translationKey('Description.V3.VerifyOwnerIdentity', TranslationNamespace.AudienceReach),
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
      '2-Step Verification',
      'Audience reach checklist title for the account security requirement.',
      translationKey('Heading.V3.TwoStepVerification', TranslationNamespace.AudienceReach),
    ),
    description:
      requirements.twoStepVerification.variant === 'GroupOwner'
        ? tPendingTranslation(
            'Ask your group owner to enable 2-Step Verification.',
            'Audience reach checklist description shown to a non-owner group member.',
            translationKey('Description.V3.GroupOwnerTwoStep', TranslationNamespace.AudienceReach),
          )
        : tPendingTranslation(
            'Protect your game & account from takeover attacks.',
            'Audience reach checklist description for enabling 2-Step Verification.',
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
            'Review your questionnaire submission and see your regional ratings.',
            'Audience reach checklist description when the content rating questionnaire is complete.',
            translationKey(
              'Description.V3.ReviewContentRating',
              TranslationNamespace.AudienceReach,
            ),
          ),
          status: 'Complete',
          onSelect: requirements.contentRating.onSelect,
        }
      : {
          id: 'ContentRating',
          title: tPendingTranslation(
            'Content rating questionnaire',
            'Audience reach checklist title for the content rating requirement.',
            translationKey('Heading.V3.ContentRating', TranslationNamespace.AudienceReach),
          ),
          description: tPendingTranslation(
            'Get a maturity rating to make your experience eligible for reach.',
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

  const hepCompleteTitle = tPendingTranslation(
    'Completed the Kids & Select review',
    'Audience reach checklist title when the Kids & Select review is complete.',
    translationKey('Heading.V3.HepComplete', TranslationNamespace.AudienceReach),
  );

  let highlyEngagedPlayersCopy: TAudienceReachRequirementCopy;
  switch (requirements.highlyEngagedPlayers.state) {
    case 'ExpeditedReview': {
      const { refundEligibleAt } = requirements.highlyEngagedPlayers;
      const isRefundEligible =
        refundEligibleAt !== undefined && refundEligibleAt.getTime() <= renderedAt;
      highlyEngagedPlayersCopy = {
        id: 'HighlyEngagedPlayers',
        title: tPendingTranslation(
          'Expedited the Kids & Select review',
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
        title: hepCompleteTitle,
        description: hepMaintainDescription,
        footer: hepFooter,
        status: 'Complete',
        onSelect: requirements.highlyEngagedPlayers.onSelect,
      };
      break;
    // Exempt games skip the engagement threshold, so neither the player count nor the maintenance
    // requirement applies to them.
    case 'Exempt':
      highlyEngagedPlayersCopy = {
        id: 'HighlyEngagedPlayers',
        title: hepCompleteTitle,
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
          'Complete the Kids & Select review',
          'Audience reach checklist title for the Kids & Select review requirement.',
          translationKey('Heading.V3.HepIncomplete', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          'To reach players under 16, your game needs a safety review and 250 highly engaged players. You can pay a refundable fee to expedite this review.',
          'Audience reach checklist description for the Kids & Select review requirement.',
          translationKey('Description.V3.HighlyEngagedPlayers', TranslationNamespace.AudienceReach),
        ),
        footer: hepFooter,
        infoTooltip: tPendingHtmlTranslation(
          'We use data from highly engaged players to decide if your game is appropriate for kids. {linkStart}View details{linkEnd}',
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

  let publishingFeeCopy: TAudienceReachRequirementCopy;
  switch (requirements.publishingFee.state) {
    case 'WaivedByPlus':
      publishingFeeCopy = {
        id: 'PublishingFee',
        title: tPendingTranslation(
          'Kids & Select publishing fee',
          'Audience reach checklist title for the refundable publishing fee.',
          translationKey('Heading.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          'This fee is waived because you are a Roblox Plus subscriber.',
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
        title: tPendingTranslation(
          'Kids & Select publishing fee',
          'Audience reach checklist title for the refundable publishing fee.',
          translationKey('Heading.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          'This fee is waived because you paid for an expedited review.',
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
          'Kids & Select publishing fee',
          'Audience reach checklist title for the refundable publishing fee.',
          translationKey('Heading.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
        description: refundDate
          ? tPendingTranslation(
              'Publishing fee will be refunded on {date}.',
              'Audience reach checklist description for a paid publishing fee with its refund date.',
              translationKey('Description.V3.FeePaid', TranslationNamespace.AudienceReach),
              { date: formatDate(refundDate) },
            )
          : tPendingTranslation(
              'Publishing fee will be refunded after 90 days.',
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
          'Kids & Select publishing fee',
          'Audience reach checklist title for the refundable publishing fee.',
          translationKey('Heading.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
        description: refundDate
          ? tPendingTranslation(
              'Publishing fee was refunded on {date}.',
              'Audience reach checklist description for a refunded publishing fee with its refund date.',
              translationKey('Description.V3.FeeRefunded', TranslationNamespace.AudienceReach),
              { date: formatDate(refundDate) },
            )
          : tPendingTranslation(
              'Publishing fee has been refunded.',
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
        title: tPendingTranslation(
          'Kids & Select publishing fee',
          'Audience reach checklist title for the refundable publishing fee.',
          translationKey('Heading.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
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
        title: tPendingTranslation(
          'Kids & Select publishing fee',
          'Audience reach checklist title for the refundable publishing fee.',
          translationKey('Heading.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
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
        title: tPendingTranslation(
          'Kids & Select publishing fee',
          'Audience reach checklist title for the refundable publishing fee.',
          translationKey('Heading.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
        description: tPendingTranslation(
          'Refundable 1,000 Robux fee required to reach players under 16.',
          'Audience reach checklist description when the publishing fee is required.',
          translationKey('Description.V3.PublishingFee', TranslationNamespace.AudienceReach),
        ),
        status: 'Incomplete',
        onSelect: requirements.publishingFee.onSelect,
      };
      break;
  }

  return {
    checklistHeading:
      publicationState === 'Playtest'
        ? tPendingTranslation(
            'Prepare your game to maximize reach',
            'Audience reach checklist heading for an experience in playtest.',
            translationKey('Heading.V3.PrepareToMaximizeReach', TranslationNamespace.AudienceReach),
          )
        : tPendingTranslation(
            "Maximize your game's reach",
            'Audience reach checklist heading for a public experience.',
            translationKey('Heading.V3.MaximizeReach', TranslationNamespace.AudienceReach),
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
