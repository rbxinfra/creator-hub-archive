import { Fragment, useCallback, useEffect, useState, type ReactElement } from 'react';
import { useRouter } from 'next/router';
import { Button, clsx, Divider, Icon, VisuallyHidden } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useQuestionnaireV2Gate from '@modules/experience-questionnaire/hooks/useQuestionnaireV2Gate';
import { useSnackbarAlert } from '@modules/miscellaneous/hooks';
import useStudio, { EStudioTaskType } from '@modules/miscellaneous/hooks/useStudio';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ModerationStatus, useEligibility } from '../contexts/EligibilityContext';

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
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  // The icon is the only difference between a met and unmet requirement, so the status has to be
  // exposed as text for screen readers.
  const statusLabel = isComplete
    ? tPendingTranslation(
        'Requirement met',
        'Screen-reader-only label on the checkmark next to an ads eligibility requirement the experience already satisfies.',
        translationKey(
          'Label.EligibilityRequirementMet',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )
    : tPendingTranslation(
        'Requirement not met',
        'Screen-reader-only label on the empty checkmark next to an ads eligibility requirement the experience has not satisfied yet.',
        translationKey(
          'Label.EligibilityRequirementNotMet',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      );

  return (
    <span className='flex shrink-0'>
      <Icon
        name={isComplete ? 'icon-regular-circle-check' : 'icon-regular-circle'}
        size='Medium'
        className={isComplete ? 'content-system-success' : 'content-muted'}
      />
      <VisuallyHidden>{statusLabel}</VisuallyHidden>
    </span>
  );
};

const EligibilityRow = ({
  eligibilityInfo,
  eligibilityDetails,
  universePassesEligibilityItem,
  action,
  showActionButton = true,
  actionDisabled = false,
  actionButtonVariant = 'Standard',
  statusIcon,
  isEligibilityInfoError = false,
}: {
  eligibilityInfo: string;
  eligibilityDetails: string;
  universePassesEligibilityItem: boolean;
  action?: RerouteAction | FunctionAction;
  showActionButton?: boolean;
  actionDisabled?: boolean;
  actionButtonVariant?: 'Emphasis' | 'Standard';
  statusIcon?: ReactElement;
  isEligibilityInfoError?: boolean;
}) => {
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
    <div className='flex items-center gap-large padding-y-large'>
      {statusIcon ?? <EligibilityStatusIcon isComplete={universePassesEligibilityItem} />}
      <div className='flex flex-col fill gap-xsmall'>
        <span
          className={clsx(
            'text-title-medium',
            isEligibilityInfoError ? 'content-system-alert' : 'content-emphasis',
          )}>
          {eligibilityInfo}
        </span>
        <span className='text-body-small content-default'>{eligibilityDetails}</span>
      </div>
      {!universePassesEligibilityItem && showActionButton && action && (
        <Button
          className='shrink-0'
          variant={actionButtonVariant}
          size='Small'
          isDisabled={actionDisabled}
          onClick={handleClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
};

const ImmersiveAdsEligibilityContent = ({ canConfigure }: { canConfigure: boolean }) => {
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

  const redirectToContentSettingsPage = useCallback(() => {
    void router.push(`/dashboard/creations/experiences/${universeId}/configure`);
  }, [router, universeId]);

  const redirectToExperienceQuestionnairePage = useCallback(() => {
    void router.push(`/dashboard/creations/experiences/${universeId}/experience-questionnaire`);
  }, [router, universeId]);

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

  const rows = [
    <EligibilityRow
      key='id-verification'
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
    />,
    <EligibilityRow
      key='two-step-verification'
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
    />,
    <EligibilityRow
      key='public-experience'
      eligibilityInfo={translate('Description.VerifyPublicExperience')}
      eligibilityDetails={translate('Description.VerifyPublicExperienceDetails')}
      universePassesEligibilityItem={isUniversePublic}
      showActionButton={canConfigure}
      action={{
        label: tPendingTranslation(
          'Edit',
          'Generic button label meaning "change or modify this item". Used across Creator Hub to open a settings or configuration screen for editing. Keep short; appears on a small button.',
          translationKey('Action.Edit', TranslationNamespace.Controls),
        ),
        func: redirectToContentSettingsPage,
      }}
    />,
    // `shouldUseV2` is false until both flags load, so rendering early would show the old copy and
    // then swap it. Wait for the gate like `ExperienceQuestionnaireContainer` does.
    isQuestionnaireGateFetched && (
      <EligibilityRow
        key='questionnaire'
        eligibilityInfo={questionnaireInfo}
        eligibilityDetails={questionnaireDetails}
        universePassesEligibilityItem={
          !isExperienceGuidelinesRejectedOrProhibited && meetsQuestionnaireContentRequirements
        }
        showActionButton={canConfigure}
        action={{
          label: translateKey(translationKey('Action.Continue', TranslationNamespace.Controls)),
          func: redirectToExperienceQuestionnairePage,
        }}
      />
    ),
    <EligibilityRow
      key='mau'
      eligibilityInfo={translate('Description.VerifyMAU')}
      eligibilityDetails={translate('Description.VerifyMAUDetails')}
      universePassesEligibilityItem={isUniverseOverAnalyticsThreshold}
      showActionButton={false}
    />,
    isPendingGuidelinesModeration && (
      <EligibilityRow
        key='questionnaire-review'
        eligibilityInfo={translate('Label.NeedsQuestionnaireReview')}
        eligibilityDetails={translate('Label.NeedsQuestionnaireReviewDetail')}
        universePassesEligibilityItem={false}
        showActionButton={canConfigure}
        statusIcon={
          <Icon
            name='icon-regular-clock'
            size='Medium'
            className='shrink-0 content-system-warning'
          />
        }
        action={{
          label: translate(
            hasRequestedQuestionnaireReview
              ? 'Label.QuestionnaireReviewRequested'
              : 'Label.RequestQuestionnaireReview',
          ),
          func: handleRequestQuestionnaireReviewClick,
        }}
        actionDisabled={hasRequestedQuestionnaireReview}
        actionButtonVariant='Emphasis'
      />
    ),
  ].filter((row) => row !== false);

  return (
    <div className='flex flex-col'>
      <p className='margin-none text-body-medium content-default'>
        {translate('Description.ChecklistForEligibility')}
      </p>
      {canConfigure && (
        <div className='padding-top-large padding-bottom-medium'>
          <Button
            variant='Standard'
            size='Medium'
            isDisabled={!isUniverseEligible || isQuestionnaireNotApproved}
            onClick={handleInsertAdsButtonClick}>
            <span className='flex items-center gap-small'>
              <span>{translate('Action.AddInStudio')}</span>
              <Icon name='icon-regular-arrow-up-right-from-square' size='Small' aria-hidden />
            </span>
          </Button>
        </div>
      )}
      <div className='flex flex-col'>
        {rows.map((row, index) => (
          <Fragment key={row.key}>
            {index > 0 && <Divider />}
            {row}
          </Fragment>
        ))}
      </div>
    </div>
  );
};

export default withTranslation(ImmersiveAdsEligibilityContent, [
  TranslationNamespace.ImmersiveAdsAnalytics,
  TranslationNamespace.Controls,
]);
