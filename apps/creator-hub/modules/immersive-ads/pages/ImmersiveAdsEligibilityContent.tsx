import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
import {
  AccessTimeIcon,
  Button,
  CheckCircleIcon,
  CheckCircleOutlineIcon,
  Divider,
  OpenInNewIcon,
  Typography,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useQuestionnaireV2Gate from '@modules/experience-questionnaire/hooks/useQuestionnaireV2Gate';
import { useSnackbarAlert } from '@modules/miscellaneous/hooks';
import useStudio, { EStudioTaskType } from '@modules/miscellaneous/hooks/useStudio';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ModerationStatus, useEligibility } from '../contexts/EligibilityContext';
import useImmersiveAdsPageStyles from './ImmersiveAdsPage.styles';

interface RerouteAction {
  label: string;
  url: string;
}

interface FunctionAction {
  label: string;
  func: () => void;
}

const REQUESTED_REVIEW_KEY = 'immersive_ads_eligibility_requested_cmq_review';
const REQUESTED_REVIEW_TTL_MS = 24 * 60 * 60 * 1000; // 1 day

function getHasRequestedReviewFromCache(universeId: number): number | null {
  const val = localStorage.getItem(`${REQUESTED_REVIEW_KEY}_${universeId}`);
  if (!val) {
    return null;
  }
  const requestedAt = Number.parseInt(val, 10);
  return Number.isNaN(requestedAt) ? null : requestedAt;
}

function setHasRequestedReviewFromCache(universeId: number): void {
  localStorage.setItem(`${REQUESTED_REVIEW_KEY}_${universeId}`, String(Date.now()));
}

function clearHasRequestedReviewFromCache(universeId: number): void {
  localStorage.removeItem(`${REQUESTED_REVIEW_KEY}_${universeId}`);
}

const EligibilityStatusIcon = ({ isComplete }: { isComplete: boolean }) => {
  const {
    classes: { eligibilityIconStyle },
  } = useImmersiveAdsPageStyles();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  // Filled vs outlined is the only visual difference between a met and unmet requirement, so the
  // status has to be exposed as text for screen readers.
  return isComplete ? (
    <CheckCircleIcon
      className={eligibilityIconStyle}
      titleAccess={tPendingTranslation(
        'Requirement met',
        'Screen-reader-only label on the checkmark next to an ads eligibility requirement the experience already satisfies.',
        translationKey(
          'Label.EligibilityRequirementMet',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )}
    />
  ) : (
    <CheckCircleOutlineIcon
      className={eligibilityIconStyle}
      titleAccess={tPendingTranslation(
        'Requirement not met',
        'Screen-reader-only label on the empty checkmark next to an ads eligibility requirement the experience has not satisfied yet.',
        translationKey(
          'Label.EligibilityRequirementNotMet',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )}
    />
  );
};

const EligibilityRow = ({
  eligibilityInfo,
  eligibilityDetails,
  universePassesEligibilityItem,
  action,
  showActionButton = true,
  actionDisabled = false,
  actionButtonColor = 'secondary',
  statusIcon,
  isEligibilityInfoError = false,
}: {
  eligibilityInfo: string;
  eligibilityDetails: string;
  universePassesEligibilityItem: boolean;
  action?: RerouteAction | FunctionAction;
  showActionButton?: boolean;
  actionDisabled?: boolean;
  actionButtonColor?: 'primaryBrand' | 'secondary';
  statusIcon?: React.ReactNode;
  isEligibilityInfoError?: boolean;
}) => {
  const {
    classes: {
      eligibilityDescriptionContainer,
      eligibilityRowDividerStyle,
      eligibilityRowContainer,
      actionButtonStyle,
    },
  } = useImmersiveAdsPageStyles();

  const handleClick = () => {
    if (action) {
      if ('url' in action) {
        window.location.href = action.url;
      } else if ('func' in action && action.func) {
        action.func();
      }
    }
  };

  return (
    <div>
      <div className={eligibilityRowContainer}>
        {statusIcon ?? <EligibilityStatusIcon isComplete={universePassesEligibilityItem} />}
        <div className={eligibilityDescriptionContainer}>
          <Typography color={isEligibilityInfoError ? 'error' : undefined} variant='body1'>
            {eligibilityInfo}
          </Typography>
          <Typography variant='body2'>{eligibilityDetails}</Typography>
        </div>
        {!universePassesEligibilityItem && showActionButton && action && (
          <Button
            onClick={handleClick}
            className={actionButtonStyle}
            size='small'
            variant='contained'
            color={actionButtonColor}
            disabled={actionDisabled}>
            {action.label}
          </Button>
        )}
      </div>
      <Divider className={eligibilityRowDividerStyle} />
    </div>
  );
};

const ImmersiveAdsEligibilityContent = () => {
  const {
    classes: {
      descriptionStyle,
      eligibilityActionsContainer,
      eligibilityContainer,
      eligibilityIconStyle,
      openInNewIconContainer,
      insertAdsButtonContainer,
    },
  } = useImmersiveAdsPageStyles();
  const intl = useTranslation();
  const { translate } = intl;
  const { translate: translateKey, tPendingTranslation } = useTranslationWrapper(intl);
  const { shouldUseV2: isContentRatingQuestionnaire, isFetched: isQuestionnaireGateFetched } =
    useQuestionnaireV2Gate();
  const router = useRouter();
  const showSnackbarMessage = useSnackbarAlert();
  const { open } = useStudio();
  const {
    eligibilityState: {
      isUniverseEligible,
      isUniverseOwnerVerified,
      isUniverseOwner2FAEnabled,
      isUniversePublic,
      isExperienceGuidelinesCompleted,
      isUniverseOverAnalyticsThreshold,
      isUniverseOwner,
      isUniverseOwnerAgeEligible,
      isExperienceNotRestricted,
      doesExperienceNotContainFreeFormUgc,
      experienceGuidelinesModerationStatus,
    },
    requestQuestionnaireReview,
  } = useEligibility();

  const isQuestionnaireNotApproved =
    experienceGuidelinesModerationStatus !== ModerationStatus.Approved;

  const meetsQuestionnaireContentRequirements =
    isExperienceGuidelinesCompleted &&
    isExperienceNotRestricted &&
    doesExperienceNotContainFreeFormUgc;

  const isExperienceGuidelinesRejectedOrProhibited =
    experienceGuidelinesModerationStatus === ModerationStatus.Rejected ||
    experienceGuidelinesModerationStatus === ModerationStatus.ProhibitedContent;
  const isPendingGuidelinesModeration =
    isUniverseEligible && isQuestionnaireNotApproved && !isExperienceGuidelinesRejectedOrProhibited;

  const isOwnerVerifiedAndNotAgeEligible = isUniverseOwnerVerified && !isUniverseOwnerAgeEligible;

  let idVerificationInfo = isUniverseOwner
    ? translate('Description.VerifyIDv2')
    : translate('Description.VerifyOwnerIDv2');
  let idVerificationDetails = isUniverseOwner
    ? translate('Description.VerifyIDDetailsv2')
    : translate('Description.VerifyOwnerIDDetailsv2');
  if (isOwnerVerifiedAndNotAgeEligible) {
    idVerificationInfo = translate('Description.AccountUnder13');
    idVerificationDetails = translate('Description.AccountUnder13Details');
  }

  const questionnaireInfo = isContentRatingQuestionnaire
    ? tPendingTranslation(
        'Complete the content rating questionnaire',
        'Ads eligibility checklist item title. The creator must complete the content rating questionnaire for their experience before it can show ads.',
        translationKey(
          'Description.VerifyContentRatingQuestionnaire',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )
    : translate('Description.VerifyContentMaturityQuestionnaire');
  const questionnaireDetails = isContentRatingQuestionnaire
    ? tPendingTranslation(
        'Questionnaire must be completed and must not contain free-form UGC, strong language, romance, and social hangout with private spaces.',
        'Ads eligibility checklist item details. Lists the content rating questionnaire answers that make an experience ineligible for ads. UGC means user-generated content.',
        translationKey(
          'Description.VerifyContentRatingQuestionnaireDetails',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )
    : translate('Description.VerifyQuestionnaireDetailsv2');

  const { id: universeId } = useUniverseResource();

  const [hasRequestedQuestionnaireReview, setHasRequestedQuestionnaireReview] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || universeId <= 0) {
      return;
    }
    const isFinalStatus =
      experienceGuidelinesModerationStatus === ModerationStatus.Approved ||
      experienceGuidelinesModerationStatus === ModerationStatus.Rejected ||
      experienceGuidelinesModerationStatus === ModerationStatus.ProhibitedContent;
    if (isFinalStatus) {
      clearHasRequestedReviewFromCache(universeId);
      // oxlint-disable-next-line react/set-state-in-effect -- syncing local state from cache on mount
      setHasRequestedQuestionnaireReview(false);
    } else {
      const requestedAt = getHasRequestedReviewFromCache(universeId);
      const isWithinTtl =
        requestedAt !== null && Date.now() - requestedAt <= REQUESTED_REVIEW_TTL_MS;
      if (!isWithinTtl) {
        clearHasRequestedReviewFromCache(universeId);
      }
      setHasRequestedQuestionnaireReview(isWithinTtl);
    }
  }, [universeId, experienceGuidelinesModerationStatus]);

  const redirectToContentSettingsPage = () => {
    void router.push(`/dashboard/creations/experiences/${universeId}/configure`);
  };

  const redirectToExperienceQuestionnairePage = () => {
    void router.push(`/dashboard/creations/experiences/${universeId}/experience-questionnaire`);
  };

  const handleRequestQuestionnaireReviewClick = useCallback(async () => {
    if (universeId <= 0) {
      return;
    }
    try {
      await requestQuestionnaireReview(universeId);
      setHasRequestedReviewFromCache(universeId);
      setHasRequestedQuestionnaireReview(true);
    } catch {
      clearHasRequestedReviewFromCache(universeId);
      setHasRequestedQuestionnaireReview(false);
      showSnackbarMessage('error', translate('Label.RequestQuestionnaireReviewError'));
    }
  }, [universeId, requestQuestionnaireReview, showSnackbarMessage, translate]);

  const handleInsertAdsButtonClick = useCallback(() => {
    open({ task: EStudioTaskType.Default });
  }, [open]);

  return (
    <div className={eligibilityContainer}>
      <div className={descriptionStyle}>
        <Typography>{translate('Description.ChecklistForEligibility')}</Typography>
      </div>
      <div className={insertAdsButtonContainer}>
        <Button
          color='primaryBrand'
          size='medium'
          variant='contained'
          disabled={!isUniverseEligible || isQuestionnaireNotApproved}
          onClick={handleInsertAdsButtonClick}>
          {translate('Label.InsertAds')}
          <div className={openInNewIconContainer}>
            <OpenInNewIcon />
          </div>
        </Button>
      </div>
      <div className={eligibilityActionsContainer}>
        <EligibilityRow
          eligibilityInfo={idVerificationInfo}
          eligibilityDetails={idVerificationDetails}
          universePassesEligibilityItem={isUniverseOwnerVerified && isUniverseOwnerAgeEligible}
          isEligibilityInfoError={isOwnerVerifiedAndNotAgeEligible}
          // The action opens the viewer's own account settings, so it can only help the owner.
          showActionButton={isUniverseOwner && !isUniverseOwnerVerified}
          action={{
            label: tPendingTranslation(
              'Verify',
              'Generic button label meaning "begin verification". Used across Creator Hub wherever a user needs to verify something, such as their identity or account details. Keep short; appears on a small button.',
              translationKey('Action.Verify', TranslationNamespace.Controls),
            ),
            url: `https://www.${process.env.robloxSiteDomain}/my/account#!/info`,
          }}
        />
        <EligibilityRow
          eligibilityInfo={
            isUniverseOwner
              ? translate('Description.VerifyTwoStep')
              : translate('Description.VerifyOwnerTwoStep')
          }
          eligibilityDetails={
            isUniverseOwner
              ? translate('Description.VerifyTwoStepDetails')
              : translate('Description.VerifyOwnerTwoStepDetails')
          }
          universePassesEligibilityItem={isUniverseOwner2FAEnabled}
          // Same as the ID row: 2-step verification can only be turned on by the owner.
          showActionButton={isUniverseOwner}
          action={{
            label: tPendingTranslation(
              'Turn on',
              'Button label on the ads eligibility checklist. Opens account security settings so the experience owner can turn on 2-step verification.',
              translationKey(
                'Action.TurnOnTwoStepVerification',
                TranslationNamespace.ImmersiveAdsAnalytics,
              ),
            ),
            url: `https://www.${process.env.robloxSiteDomain}/my/account#!/security`,
          }}
        />
        <EligibilityRow
          eligibilityInfo={translate('Description.VerifyPublicExperience')}
          eligibilityDetails={translate('Description.VerifyPublicExperienceDetails')}
          universePassesEligibilityItem={isUniversePublic}
          action={{
            label: tPendingTranslation(
              'Edit',
              'Generic button label meaning "change or modify this item". Used across Creator Hub to open a settings or configuration screen for editing. Keep short; appears on a small button.',
              translationKey('Action.Edit', TranslationNamespace.Controls),
            ),
            func: () => redirectToContentSettingsPage(),
          }}
        />
        {/* `shouldUseV2` is false until both flags load, so rendering early would show the old
            copy and then swap it. Wait for the gate like `ExperienceQuestionnaireContainer` does. */}
        {isQuestionnaireGateFetched && (
          <EligibilityRow
            eligibilityInfo={questionnaireInfo}
            eligibilityDetails={questionnaireDetails}
            universePassesEligibilityItem={
              !isExperienceGuidelinesRejectedOrProhibited && meetsQuestionnaireContentRequirements
            }
            action={{
              label: translateKey(translationKey('Action.Continue', TranslationNamespace.Controls)),
              func: () => redirectToExperienceQuestionnairePage(),
            }}
          />
        )}
        <EligibilityRow
          eligibilityInfo={translate('Description.VerifyMAU')}
          eligibilityDetails={translate('Description.VerifyMAUDetails')}
          universePassesEligibilityItem={isUniverseOverAnalyticsThreshold}
          showActionButton={false}
        />
        {isPendingGuidelinesModeration && (
          <EligibilityRow
            eligibilityInfo={translate('Label.NeedsQuestionnaireReview')}
            eligibilityDetails={translate('Label.NeedsQuestionnaireReviewDetail')}
            universePassesEligibilityItem={false}
            statusIcon={<AccessTimeIcon className={eligibilityIconStyle} color='warning' />}
            action={{
              label: translate(
                hasRequestedQuestionnaireReview
                  ? 'Label.QuestionnaireReviewRequested'
                  : 'Label.RequestQuestionnaireReview',
              ),
              func: handleRequestQuestionnaireReviewClick,
            }}
            actionDisabled={hasRequestedQuestionnaireReview}
            actionButtonColor='primaryBrand'
          />
        )}
      </div>
    </div>
  );
};

export default withTranslation(ImmersiveAdsEligibilityContent, [
  TranslationNamespace.ImmersiveAdsAnalytics,
  TranslationNamespace.Controls,
]);
