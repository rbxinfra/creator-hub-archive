import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { SelectStatusEnum } from '@rbx/client-core-content-api/v1';
import { V2Beta1ModerationStatus } from '@rbx/client-experience-guidelines-service/v1';
import { Alert, Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { withTranslation, useTranslation, useLocalization } from '@rbx/intl';
import { MetadataStatus } from '../../clients/experienceQuestionnaire';
import ContextBanner from '../../components/ContextBanner';
import EmptyState from '../../components/shared/EmptyState';
import FailureView from '../../components/shared/FailureView';
import Link from '../../components/shared/Link';
import PageLoading from '../../components/shared/PageLoading';
import { CONTENT_UNRATED } from '../../constants/links';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import useProposedPreview from '../../hooks/useProposedPreview';
import useUniversePublishEligibility from '../../hooks/useUniversePublishEligibility';
import type { ActivityEvent } from '../../interfaces/types';
import {
  getDetailedGuidelinesV2QueryKey,
  getModeratorAssistanceQueryKey,
  isLatestPublishPending,
  useActivityLog,
  useActivityLogById,
  useDetailedGuidelinesV2,
  useMetadataStatus,
  useQuestionnairePublishStatusList,
} from '../../utils/queries';
import type { ModAssistChoice } from '../../utils/questionnaireEvents';
import ModerationFeedbackDialog from './ModerationFeedbackDialog';
import RatingsContent, { type BadgeStatus } from './RatingsContent';
import Timeline from './Timeline';

const CONTENT_RATINGS_DOCS_URL =
  'https://create.roblox.com/docs/production/publishing/content-ratings';
const reloadPage = () => window.location.reload();

// Foundation's tab trigger is a `<button>` with no text color, so iOS Safari draws its label in the
// system blue.
const TAB_TRIGGER_CLASS_NAME =
  'padding-x-small content-default data-[state=active]:content-emphasis';

/** A real link (Ctrl/middle-click work) for an `Alert` action that opens in a new tab. */
const newTabLink = (href: string, label: string) => (
  <a href={href} target='_blank' rel='noopener noreferrer'>
    {label}
  </a>
);

interface QuestionnaireOverviewV2Props {
  universeId: number;
  onStartQuestionnaire: () => void;
  showSubmissionSuccessAlert: boolean;
  onDismissSubmissionSuccessAlert: () => void;
  onAcceptProposedQuestionnaire: () => void;
  onEditProposedQuestionnaire: () => void;
  /** Telemetry hook for the U18 fill-from-scratch choice; Accept/Edit are logged by the container. */
  onModAssistChoiceClicked?: (choice: ModAssistChoice) => void;
  /** Telemetry hook fired once when the proposed-review choices become usable. */
  onModAssistReviewShown?: () => void;
  isAcceptingProposedQuestionnaire?: boolean;
  hasAcceptedProposedQuestionnaire?: boolean;
  isEditingProposedQuestionnaire?: boolean;
  isOverEighteenQuestionnaire: boolean;
  /** Only O18 can edit a proposed questionnaire, and not once the server has refused it. */
  canEditProposedQuestionnaire: boolean;
  enableProposedIarcQuestionnaire?: boolean;
  proposedSubmissionQuestionnaireIds?: {
    mainQuestionnaireId: string;
    additionalQuestionnaireId: string;
  };
}

const QuestionnaireOverviewV2: FunctionComponent<QuestionnaireOverviewV2Props> = ({
  universeId,
  onStartQuestionnaire,
  showSubmissionSuccessAlert,
  onDismissSubmissionSuccessAlert,
  onAcceptProposedQuestionnaire,
  onEditProposedQuestionnaire,
  onModAssistChoiceClicked,
  onModAssistReviewShown,
  isAcceptingProposedQuestionnaire = false,
  hasAcceptedProposedQuestionnaire = false,
  isEditingProposedQuestionnaire = false,
  isOverEighteenQuestionnaire,
  canEditProposedQuestionnaire,
  enableProposedIarcQuestionnaire = false,
  proposedSubmissionQuestionnaireIds,
}) => {
  const { translate, translateHTML } = useTranslation();
  const { locale } = useLocalization();
  const router = useRouter();
  const [showInfoBanner, setShowInfoBanner] = useState(true);
  const [showModerationBanner, setShowModerationBanner] = useState(true);
  const [isModerationDialogOpen, setIsModerationDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('ratings');
  const deepLinkHandled = useRef(false);
  const [deepLinkEvent, setDeepLinkEvent] = useState<ActivityEvent | null>(null);

  const activityLogId =
    typeof router.query.activityLogId === 'string' ? router.query.activityLogId : undefined;
  const [initialActivityLogId] = useState(activityLogId);

  const { data: activityEvents = [], isLoading: isActivityLoading } = useActivityLog(universeId);
  const { data: deepLinkActivityData, isLoading: isDeepLinkActivityLoading } = useActivityLogById(
    universeId,
    activityLogId,
  );
  const hasActivity = activityEvents.length > 0 || deepLinkActivityData != null;
  const isInitialDeepLinkActivityLoading =
    initialActivityLogId !== undefined &&
    activityLogId === initialActivityLogId &&
    isDeepLinkActivityLoading;

  useEffect(() => {
    if (deepLinkHandled.current || !activityLogId || !deepLinkActivityData) {
      return;
    }
    deepLinkHandled.current = true;
    setActiveTab('activity');
    setDeepLinkEvent(deepLinkActivityData);
  }, [activityLogId, deepLinkActivityData]);

  const handleSelectedEventChange = useCallback(
    async (event: ActivityEvent | null) => {
      const { activityLogId: _removed, ...restQuery } = router.query;
      await router.replace(
        {
          pathname: router.pathname,
          query: event ? { ...restQuery, activityLogId: event.id } : restQuery,
        },
        undefined,
        { shallow: true },
      );
    },
    [router],
  );
  // The container only renders this once its own guidelines, metadata status and publish status
  // requests have settled, so reuse those results: refetching a failed one here put the container
  // back into loading, which unmounted this and refetched again on the next mount.
  const {
    data: detailedGuidelines,
    isLoading: isDetailedGuidelinesLoading,
    isLoadingError: isDetailedGuidelinesLoadingError,
  } = useDetailedGuidelinesV2(universeId, { retryOnMount: false });
  const {
    data: metadataStatusData,
    isLoading: isMetadataStatusLoading,
    isLoadingError: isMetadataStatusLoadingError,
  } = useMetadataStatus(universeId, { retryOnMount: false });
  const {
    data: publishStatusListData,
    isLoading: isPublishStatusLoading,
    isLoadingError: isPublishStatusLoadingError,
    isSuccess: isPublishStatusSuccess,
  } = useQuestionnairePublishStatusList(universeId, { retryOnMount: false });
  const { data: publishEligibility } = useUniversePublishEligibility(universeId);
  const queryClient = useQueryClient();
  const isPublishPending = isLatestPublishPending(publishStatusListData);
  const wasPublishPendingRef = useRef(isPublishPending);
  useEffect(() => {
    if (wasPublishPendingRef.current && !isPublishPending) {
      void queryClient.invalidateQueries({ queryKey: getDetailedGuidelinesV2QueryKey(universeId) });
      void queryClient.invalidateQueries({ queryKey: getModeratorAssistanceQueryKey(universeId) });
    }
    wasPublishPendingRef.current = isPublishPending;
  }, [isPublishPending, queryClient, universeId]);
  const {
    data: proposedPreview,
    isError: isProposedPreviewError,
    isPending: isProposedPreviewPending,
    loadedKey: proposedPreviewLoadedKey,
  } = useProposedPreview(universeId, proposedSubmissionQuestionnaireIds);
  const hasProposedSubmission = Boolean(proposedSubmissionQuestionnaireIds);
  const hasProposedPreview = hasProposedSubmission && !isProposedPreviewError;
  const isProposedPreviewLoading =
    hasProposedSubmission &&
    (isProposedPreviewPending || (!proposedPreview && !isProposedPreviewError));
  const isMetadataIncomplete = metadataStatusData?.status === MetadataStatus.Incomplete;
  // Without these the page can't tell whether its actions are allowed, so it shows FailureView.
  const hasLoadingError =
    isPublishStatusLoadingError || isDetailedGuidelinesLoadingError || isMetadataStatusLoadingError;
  const hasSubmittedQuestionnaire = (publishStatusListData?.statuses?.length ?? 0) > 0;
  const hasQuestionnaire = hasSubmittedQuestionnaire || hasProposedSubmission;
  const contentMaturity =
    detailedGuidelines?.ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation
      ?.contentMaturity;
  const hasRobloxMaturityRating =
    Boolean(contentMaturity && contentMaturity !== CONTENT_UNRATED) ||
    (detailedGuidelines?.restrictedCountries?.length ?? 0) > 0;
  const shouldShowEmptyState =
    !showSubmissionSuccessAlert && !hasQuestionnaire && !hasRobloxMaturityRating;

  // Identifies one preview request (the two questionnaire IDs plus the locale). The preview
  // mutation keeps serving the previous proposal's data until the next request resolves, so
  // anything gated on a *loaded* preview must compare against this key rather than trusting
  // `proposedPreview` to belong to the current proposal.
  const proposedPreviewRequestKey = proposedSubmissionQuestionnaireIds
    ? `${proposedSubmissionQuestionnaireIds.mainQuestionnaireId}:${proposedSubmissionQuestionnaireIds.additionalQuestionnaireId}:${locale ?? ''}`
    : undefined;

  // Fire when the choices become usable: a submission must exist, its preview must have loaded
  // (`hasProposedPreview` alone is true while the preview still loads and the buttons render
  // disabled), and metadata must be complete (it also disables every choice button). The loaded
  // key must also match the current request key: when a refetch swaps in a new proposal, the
  // mutation still holds the previous proposal's preview until the new request resolves, and
  // firing then would log Shown for choices that never became usable (e.g. if the new preview
  // fails). No local one-shot guard: this component remounts around the stepper, so the
  // container dedupes per proposal ID above the remount boundary instead.
  useEffect(() => {
    if (
      !hasProposedSubmission ||
      !proposedPreview ||
      isMetadataIncomplete ||
      hasLoadingError ||
      proposedPreviewLoadedKey !== proposedPreviewRequestKey
    ) {
      return;
    }
    onModAssistReviewShown?.();
  }, [
    hasLoadingError,
    hasProposedSubmission,
    isMetadataIncomplete,
    onModAssistReviewShown,
    proposedPreview,
    proposedPreviewLoadedKey,
    proposedPreviewRequestKey,
  ]);

  // The start-from-scratch choice fires here, never from the container's start handler: that
  // handler is shared with the Get-a-Rating button and re-invoked by the edit flow, so logging
  // there would fire on every regular start and double-fire on every Edit.
  const handleStartFromScratchClick = useCallback(() => {
    onModAssistChoiceClicked?.('start_questionnaire');
    onStartQuestionnaire();
  }, [onModAssistChoiceClicked, onStartQuestionnaire]);

  const ratingsStatus = useMemo<BadgeStatus>(() => {
    const statuses = publishStatusListData?.statuses;
    if (!statuses || statuses.length === 0) {
      return 'NotStarted';
    }

    const latestStatus = statuses[0];
    const externalState = latestStatus.externalState?.toLowerCase();

    let derivedRatingsStatus: BadgeStatus = 'NotStarted';
    if (externalState === 'assigned') {
      derivedRatingsStatus = 'Assigned';
    } else if (externalState === 'pending') {
      derivedRatingsStatus = 'Pending';
    } else if (externalState === 'rejected') {
      derivedRatingsStatus = 'Rejected';
    }

    return derivedRatingsStatus;
  }, [publishStatusListData]);
  const isInSelect =
    publishEligibility?.selectStatus === SelectStatusEnum.Eligible &&
    publishEligibility.underReview === false;
  const showSelectBanner =
    isPublishStatusSuccess &&
    isInSelect &&
    ratingsStatus === 'NotStarted' &&
    !hasProposedSubmission;
  const moderation = detailedGuidelines?.moderation;
  const hasModerationFeedback = moderation?.moderationStatus === V2Beta1ModerationStatus.Rejected;

  // Before the loading check: once a required request has failed, offer the reload right away
  // instead of waiting on the requests still loading.
  if (hasLoadingError) {
    return <FailureView message={translate('Message.FailedToLoadPage')} onReload={reloadPage} />;
  }

  if (
    isActivityLoading ||
    isInitialDeepLinkActivityLoading ||
    isDetailedGuidelinesLoading ||
    isMetadataStatusLoading ||
    isPublishStatusLoading ||
    isProposedPreviewLoading
  ) {
    return <PageLoading />;
  }

  return (
    <div className='flex flex-col gap-xxlarge'>
      {showSubmissionSuccessAlert && (
        <Alert
          severity='Success'
          variant='Feedback'
          onDismiss={onDismissSubmissionSuccessAlert}
          closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
          {/* One inline run: the Alert message is a flex row, which drops a bare space between spans. */}
          <span>
            <span className='text-label-medium content-emphasis'>
              {translate('Alert.QuestionnaireSubmittedTitle')}
            </span>{' '}
            <span>{translate('Alert.QuestionnaireSubmittedResponse')}</span>
          </span>
        </Alert>
      )}

      {showInfoBanner && (
        <Alert
          severity={showSelectBanner ? 'Warning' : 'Info'}
          variant='Feedback'
          primaryActionLabel={translate('Action.ViewDetails')}
          primaryActionLinkTarget={newTabLink(
            CONTENT_RATINGS_DOCS_URL,
            translate('Action.ViewDetails'),
          )}
          onDismiss={() => setShowInfoBanner(false)}
          closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
          {showSelectBanner ? (
            <span>{translate('Description.BannerQueuedModAssist')}</span>
          ) : (
            translate('Banner.IarcStartRollout')
          )}
        </Alert>
      )}

      {hasModerationFeedback && showModerationBanner && (
        <Alert
          severity='Warning'
          variant='Feedback'
          primaryActionLabel={translate(
            'Action.LearnMore' /* in TranslationNamespace.DeveloperQuestionnaire */,
          )}
          primaryActionLinkTarget={newTabLink(
            CONTENT_RATINGS_DOCS_URL,
            translate('Action.LearnMore' /* in TranslationNamespace.DeveloperQuestionnaire */),
          )}
          onDismiss={() => setShowModerationBanner(false)}
          closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
          {detailedGuidelines?.submitBy
            ? translate(
                'Description.ModerationBannerWillBeUnrated' /* in TranslationNamespace.DeveloperQuestionnaire */,
                {
                  moderationGracePeriodEnd: new Intl.DateTimeFormat(locale ?? undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(detailedGuidelines.submitBy)),
                },
              )
            : translate(
                'Description.ModerationBannerUnrated' /* in TranslationNamespace.DeveloperQuestionnaire */,
              )}
        </Alert>
      )}

      {isMetadataIncomplete && (
        <Alert
          severity='Warning'
          variant='Feedback'
          hasCloseAffordance={false}
          primaryActionLabel={translate('Action.AddNow')}
          primaryActionLinkTarget={newTabLink(
            `/dashboard/creations/experiences/${universeId}/configure`,
            translate('Action.AddNow'),
          )}>
          <span className='flex flex-col'>
            <span className='text-label-medium content-emphasis'>
              {translate('Alert.QuestionnaireMetadataIncompleteTitle')}
            </span>
            <span>{translate('Alert.QuestionnaireMetadataIncompleteMessage')}</span>
          </span>
        </Alert>
      )}

      <div className='flex flex-col gap-medium medium:flex-row medium:items-center medium:justify-between medium:gap-none'>
        <div>
          <h1 className='text-heading-large margin-none'>
            {translate('Heading.MaturityAndComplianceQuestionnaireV2')}
          </h1>
          <div className='flex flex-col gap-large padding-top-xxsmall'>
            <p className='text-body-medium margin-y-none'>
              {translateHTML('Description.IARCQuestionnaireOverviewMarch', [
                {
                  opening: 'maturityRatingLinkStart',
                  closing: 'maturityRatingLinkEnd',
                  content(chunks: React.ReactNode) {
                    return (
                      <Link
                        href='https://create.roblox.com/docs/production/publishing/content-ratings'
                        target='_blank'
                        underline='always'>
                        {chunks}
                      </Link>
                    );
                  },
                },
              ])}
            </p>
            {hasProposedPreview && (
              <p className='text-body-medium margin-y-none'>
                {translate('Description.IarcQuestionnaireAcceptTerms')}
              </p>
            )}
          </div>
        </div>

        {enableProposedIarcQuestionnaire && !shouldShowEmptyState && (
          <div className='flex flex-col gap-medium medium:flex-row medium:self-start medium:padding-top-medium'>
            {hasProposedPreview && (
              <Button
                size='Medium'
                onClick={onAcceptProposedQuestionnaire}
                isDisabled={
                  isMetadataIncomplete ||
                  !proposedPreview ||
                  isProposedPreviewPending ||
                  isEditingProposedQuestionnaire ||
                  !!proposedPreview.disableSubmitButton
                }
                isLoading={isAcceptingProposedQuestionnaire}>
                {translate('Button.Accept')}
              </Button>
            )}
            <Button
              size='Medium'
              variant={
                ratingsStatus === 'NotStarted' && !hasProposedPreview ? 'Emphasis' : 'Standard'
              }
              onClick={
                canEditProposedQuestionnaire && hasProposedPreview
                  ? onEditProposedQuestionnaire
                  : hasProposedPreview
                    ? handleStartFromScratchClick // Start-from-scratch choice: logs, then starts own draft
                    : onStartQuestionnaire
              }
              isDisabled={
                isMetadataIncomplete ||
                (hasProposedPreview && (!proposedPreview || isProposedPreviewPending)) ||
                isAcceptingProposedQuestionnaire
              }
              isLoading={isEditingProposedQuestionnaire}>
              {ratingsStatus === 'NotStarted' &&
              !(hasProposedPreview && canEditProposedQuestionnaire)
                ? translate('Action.StartQuestionnaire')
                : translate('Action.Edit')}
            </Button>
            {hasModerationFeedback && (
              <Button
                onClick={() => setIsModerationDialogOpen(true)}
                size='Medium'
                variant='Standard'>
                {translate(
                  'Action.ReviewModeratorFeedback' /* in TranslationNamespace.DeveloperQuestionnaire */,
                )}
              </Button>
            )}
          </div>
        )}
      </div>

      {!enableProposedIarcQuestionnaire && !shouldShowEmptyState && (
        <div className='flex gap-small items-center'>
          <Button
            onClick={onStartQuestionnaire}
            size='Medium'
            variant='Emphasis'
            isDisabled={isMetadataIncomplete}
            isLoading={isEditingProposedQuestionnaire || isPublishStatusLoading}>
            {translate(
              ratingsStatus === 'NotStarted' ? 'Action.GetRating' : 'Action.GetANewRating',
            )}
          </Button>
          {hasModerationFeedback && (
            <Button
              onClick={() => setIsModerationDialogOpen(true)}
              size='Medium'
              variant='Standard'>
              {translate(
                'Action.ReviewModeratorFeedback' /* in TranslationNamespace.DeveloperQuestionnaire */,
              )}
            </Button>
          )}
        </div>
      )}

      {hasModerationFeedback && moderation && (
        <ModerationFeedbackDialog
          open={isModerationDialogOpen}
          onClose={() => setIsModerationDialogOpen(false)}
          moderation={moderation}
        />
      )}

      {shouldShowEmptyState ? (
        <div className='flex flex-col gap-medium'>
          {!isOverEighteenQuestionnaire && (
            <ContextBanner description={translate('Description.U18NoRatings')} />
          )}
          <EmptyState
            title={translate('Heading.NoRatings')}
            description={translate('Description.NoRatings')}>
            <Button
              onClick={onStartQuestionnaire}
              size='Medium'
              variant='Emphasis'
              isDisabled={isMetadataIncomplete}>
              {translate('Action.StartQuestionnaire')}
            </Button>
          </EmptyState>
        </div>
      ) : hasActivity || !enableProposedIarcQuestionnaire ? (
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          size='Large'
          variant='Contained'
          fitBehavior='Fit'>
          <TabsList>
            <TabsTrigger value='ratings' className={TAB_TRIGGER_CLASS_NAME}>
              {translate('Tab.Ratings')}
            </TabsTrigger>
            <TabsTrigger value='activity' className={TAB_TRIGGER_CLASS_NAME}>
              {translate('Tab.Activity')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value='ratings'>
            <RatingsContent
              ratingsStatus={ratingsStatus}
              enableProposedIarcQuestionnaire={enableProposedIarcQuestionnaire}
              hasProposedSubmission={hasProposedPreview}
              hasAcceptedProposedQuestionnaire={hasAcceptedProposedQuestionnaire}
              isAcceptingProposedQuestionnaire={isAcceptingProposedQuestionnaire}
              isDetailedGuidelinesLoading={isDetailedGuidelinesLoading}
              isProposedPreviewLoading={isProposedPreviewLoading}
              detailedGuidelines={detailedGuidelines ?? undefined}
              proposedPreview={hasProposedPreview ? proposedPreview : undefined}
              isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
            />
          </TabsContent>
          <TabsContent value='activity'>
            <Timeline
              events={activityEvents}
              initialSelectedEvent={deepLinkEvent}
              onSelectedEventChange={handleSelectedEventChange}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <RatingsContent
          ratingsStatus={ratingsStatus}
          enableProposedIarcQuestionnaire={enableProposedIarcQuestionnaire}
          hasProposedSubmission={hasProposedPreview}
          hasAcceptedProposedQuestionnaire={hasAcceptedProposedQuestionnaire}
          isAcceptingProposedQuestionnaire={isAcceptingProposedQuestionnaire}
          isDetailedGuidelinesLoading={isDetailedGuidelinesLoading}
          isProposedPreviewLoading={isProposedPreviewLoading}
          detailedGuidelines={detailedGuidelines ?? undefined}
          proposedPreview={hasProposedPreview ? proposedPreview : undefined}
          isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
        />
      )}
    </div>
  );
};

export default withTranslation(QuestionnaireOverviewV2, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
  // `Action.Close` for the alerts' and the moderation feedback dialog's close buttons.
  TranslationNamespace.Controls,
]);
