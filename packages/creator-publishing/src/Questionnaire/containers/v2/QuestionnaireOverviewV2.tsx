import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { V2Beta1ModerationStatus } from '@rbx/client-experience-guidelines-service/v1';
import { Alert, Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { withTranslation, useTranslation, useLocalization } from '@rbx/intl';
import { MetadataStatus } from '../../clients/experienceQuestionnaire';
import Link from '../../components/shared/Link';
import PageLoading from '../../components/shared/PageLoading';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import type { ActivityEvent } from '../../interfaces/types';
import {
  useActivityLog,
  useActivityLogById,
  useDetailedGuidelinesV2,
  useMetadataStatus,
  useQuestionnairePublishStatusList,
  usePreviewMultiQuestionnaireV2,
} from '../../utils/queries';
import ModerationFeedbackDialog from './ModerationFeedbackDialog';
import RatingsContent, { type BadgeStatus } from './RatingsContent';
import Timeline from './Timeline';

const CONTENT_RATINGS_DOCS_URL =
  'https://create.roblox.com/docs/production/publishing/content-ratings';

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
  isAcceptingProposedQuestionnaire?: boolean;
  isEditingProposedQuestionnaire?: boolean;
  isOverEighteenQuestionnaire: boolean;
  enableProposedIarcQuestionnaire?: boolean;
  proposedSubmissionQuestionnaireIds?: {
    mainQuestionnaireId: string;
    additionalQuestionnaireId: string;
  };
  proposedSubmissionDate?: Date | null;
}

const QuestionnaireOverviewV2: FunctionComponent<QuestionnaireOverviewV2Props> = ({
  universeId,
  onStartQuestionnaire,
  showSubmissionSuccessAlert,
  onDismissSubmissionSuccessAlert,
  onAcceptProposedQuestionnaire,
  onEditProposedQuestionnaire,
  isAcceptingProposedQuestionnaire = false,
  isEditingProposedQuestionnaire = false,
  isOverEighteenQuestionnaire,
  enableProposedIarcQuestionnaire = false,
  proposedSubmissionDate,
  proposedSubmissionQuestionnaireIds,
}) => {
  const { translate, translateHTML } = useTranslation();
  const { locale } = useLocalization();
  const formattedProposedSubmissionDate = proposedSubmissionDate
    ? new Intl.DateTimeFormat(locale ?? undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'UTC',
        timeZoneName: 'short',
      })
        .format(proposedSubmissionDate)
        .replace(/\b(AM|PM)\b/, (period) => period.toLowerCase())
    : '';
  const router = useRouter();
  const [showInfoBanner, setShowInfoBanner] = useState(true);
  const [showModerationBanner, setShowModerationBanner] = useState(true);
  const [isModerationDialogOpen, setIsModerationDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('ratings');
  const deepLinkHandled = useRef(false);
  const proposedPreviewRequestedRef = useRef<string | undefined>(undefined);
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
  const { data: detailedGuidelines, isLoading: isDetailedGuidelinesLoading } =
    useDetailedGuidelinesV2(universeId);
  const { data: metadataStatusData, isLoading: isMetadataStatusLoading } =
    useMetadataStatus(universeId);
  const { data: publishStatusListData, isLoading: isPublishStatusLoading } =
    useQuestionnairePublishStatusList(universeId);
  const {
    mutateAsync: previewMultiQuestionnaire,
    data: proposedPreview,
    isError: isProposedPreviewError,
    isPending: isProposedPreviewPending,
  } = usePreviewMultiQuestionnaireV2(universeId);
  const hasProposedSubmission = Boolean(proposedSubmissionQuestionnaireIds);
  const hasProposedPreview = hasProposedSubmission && !isProposedPreviewError;
  const isProposedPreviewLoading =
    hasProposedSubmission &&
    (isProposedPreviewPending || (!proposedPreview && !isProposedPreviewError));
  const isQuestionnaireActionLoading =
    isAcceptingProposedQuestionnaire || isEditingProposedQuestionnaire;

  useEffect(() => {
    const mainQuestionnaireId = proposedSubmissionQuestionnaireIds?.mainQuestionnaireId;
    const additionalQuestionnaireId = proposedSubmissionQuestionnaireIds?.additionalQuestionnaireId;
    if (!mainQuestionnaireId || !additionalQuestionnaireId) {
      proposedPreviewRequestedRef.current = undefined;
      return;
    }
    const requestKey = `${mainQuestionnaireId}:${additionalQuestionnaireId}:${locale ?? ''}`;
    if (proposedPreviewRequestedRef.current === requestKey) {
      return;
    }
    proposedPreviewRequestedRef.current = requestKey;
    previewMultiQuestionnaire({
      questionnaireIds: [mainQuestionnaireId, additionalQuestionnaireId],
      localeCode: locale,
      submissionState: 'Proposed',
    }).catch(() => undefined);
  }, [locale, previewMultiQuestionnaire, proposedSubmissionQuestionnaireIds]);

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
  const isMetadataIncomplete = metadataStatusData?.status === MetadataStatus.Incomplete;

  const moderation = detailedGuidelines?.moderation;
  const hasModerationFeedback = moderation?.moderationStatus === V2Beta1ModerationStatus.Rejected;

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
          severity='Info'
          variant='Feedback'
          primaryActionLabel={translate('Action.ViewDetails')}
          primaryActionLinkTarget={newTabLink(
            CONTENT_RATINGS_DOCS_URL,
            translate('Action.ViewDetails'),
          )}
          onDismiss={() => setShowInfoBanner(false)}
          closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
          {translate('Description.IARCQuestionnaireOverviewBannerMarch')}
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
          variant='System'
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

      <div className='flex items-center justify-between'>
        <h1 className='text-heading-large margin-none'>
          {translate('Heading.MaturityAndComplianceQuestionnaireV2')}
        </h1>
        {enableProposedIarcQuestionnaire && (
          <div className='flex gap-medium'>
            {hasProposedPreview && (
              <Button
                size='Medium'
                onClick={onAcceptProposedQuestionnaire}
                isDisabled={isMetadataIncomplete || !proposedPreview || isProposedPreviewPending}
                isLoading={isQuestionnaireActionLoading}>
                {translate('Button.Accept')}
              </Button>
            )}
            <Button
              size='Medium'
              variant={
                ratingsStatus === 'NotStarted' && !hasProposedPreview ? 'Emphasis' : 'Standard'
              }
              onClick={
                isOverEighteenQuestionnaire && hasProposedPreview
                  ? onEditProposedQuestionnaire // Only O18 can edit a proposed questionnaire
                  : onStartQuestionnaire
              }
              isDisabled={
                isMetadataIncomplete ||
                (hasProposedPreview && (!proposedPreview || isProposedPreviewPending))
              }
              isLoading={isQuestionnaireActionLoading}>
              {ratingsStatus === 'NotStarted'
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

      <div>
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
          <>
            <p className='text-body-medium margin-y-none'>
              {translate('Description.IarcQuestionnaireProposedDate', {
                date: formattedProposedSubmissionDate,
              })}
            </p>
            <p className='text-body-medium margin-y-none'>
              {translate('Description.IarcQuestionnaireProposedAnswersTerms')}
            </p>
          </>
        )}
      </div>

      {!enableProposedIarcQuestionnaire && (
        <div className='flex gap-small items-center'>
          <Button
            onClick={onStartQuestionnaire}
            size='Medium'
            variant='Emphasis'
            isDisabled={isMetadataIncomplete}
            isLoading={isQuestionnaireActionLoading || isPublishStatusLoading}>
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

      {hasActivity || !enableProposedIarcQuestionnaire ? (
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          size='Large'
          variant='Contained'
          fitBehavior='Fit'>
          <TabsList>
            <TabsTrigger value='ratings' className='padding-x-small'>
              {translate('Tab.Ratings')}
            </TabsTrigger>
            <TabsTrigger value='activity' className='padding-x-small'>
              {translate('Tab.Activity')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value='ratings'>
            <RatingsContent
              ratingsStatus={ratingsStatus}
              enableProposedIarcQuestionnaire={enableProposedIarcQuestionnaire}
              hasProposedSubmission={hasProposedPreview}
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
